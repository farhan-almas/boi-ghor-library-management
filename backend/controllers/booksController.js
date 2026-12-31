const pool = require('../config/db');
const config = require('../config/env');
const { LOAN_DAYS } = require('../config/constants');
const { HttpError, wrap } = require('../utils/http');
const { text, int } = require('../utils/validate');
const { findOrCreateAuthor } = require('../services/authors');
const { notify } = require('../services/notifications');

const LOCATION_PATTERN = /^[1-4]-[A-Z]-[1-9]\d*$/;

const BASE_SELECT = `
  SELECT b.book_id, b.title, b.isbn, b.publisher, b.publication_year, b.description,
         b.total_copies, b.available_copies, b.rating, b.cover_color, b.cover_image, b.location_code, b.is_active,
         a.author_id, a.author_name,
         d.department_id, d.department_name
  FROM books b
  JOIN authors a ON b.author_id = a.author_id
  JOIN departments d ON b.department_id = d.department_id
`;

exports.getAllBooks = wrap(async (req, res) => {
  const { search, department, author, availability, sort, year_from, year_to } = req.query;
  const clauses = ['b.is_active = TRUE'];
  const params = [];

  if (search) {
    clauses.push('(b.title LIKE ? OR a.author_name LIKE ? OR b.isbn LIKE ? OR d.department_name LIKE ? OR b.location_code LIKE ?)');
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }
  if (department) {
    clauses.push('d.department_id = ?');
    params.push(department);
  }
  if (author) {
    clauses.push('a.author_id = ?');
    params.push(author);
  }
  if (year_from && Number.isInteger(Number(year_from))) {
    clauses.push('b.publication_year >= ?');
    params.push(Number(year_from));
  }
  if (year_to && Number.isInteger(Number(year_to))) {
    clauses.push('b.publication_year <= ?');
    params.push(Number(year_to));
  }
  if (availability === 'available') {
    clauses.push('b.available_copies > 0');
  } else if (availability === 'unavailable') {
    clauses.push('b.available_copies = 0');
  }

  let query = BASE_SELECT;
  if (clauses.length) query += ' WHERE ' + clauses.join(' AND ');

  const sortMap = {
    title_asc: 'b.title ASC',
    title_desc: 'b.title DESC',
    rating_desc: 'b.rating DESC',
    year_desc: 'b.publication_year DESC',
  };
  query += ` ORDER BY ${sortMap[sort] || 'b.title ASC'}`;

  const [rows] = await pool.query(query, params);
  res.json(rows);
});


exports.getYearDistribution = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT publication_year AS year, COUNT(*) AS count
     FROM books
     WHERE is_active = TRUE AND publication_year IS NOT NULL
     GROUP BY publication_year
     ORDER BY publication_year ASC`
  );
  res.json(rows.map((row) => ({ ...row, year: Number(row.year), count: Number(row.count) })));
});


exports.getBookById = wrap(async (req, res) => {
  const [[book]] = await pool.query(`${BASE_SELECT} WHERE b.book_id = ? AND b.is_active = TRUE`, [req.params.id]);
  if (!book) throw new HttpError(404, 'Book not found');
  const [activeIssue] = await pool.query(
    `SELECT issue_id, due_date FROM issued_books
     WHERE user_id = ? AND book_id = ? AND status IN ('active', 'overdue') LIMIT 1`,
    [req.user.user_id, book.book_id]
  );
  const [similar] = await pool.query(
    `${BASE_SELECT} WHERE b.department_id = ? AND b.book_id != ? AND b.is_active = TRUE LIMIT 4`,
    [book.department_id, book.book_id]
  );
  res.json({
    ...book,
    is_issued: activeIssue.length > 0,
    active_issue: activeIssue[0] || null,
    loan_days: LOAN_DAYS[req.user.role],
    similar_books: similar,
  });
});

// Explore: recommendations, popular, new arrivals, random
exports.getExplore = wrap(async (req, res) => {
  const userId = req.user.user_id;

  
  const [recentDepartments] = await pool.query(
    `SELECT b.department_id
     FROM reading_history rh
     JOIN books b ON rh.book_id = b.book_id
     WHERE rh.user_id = ?
     GROUP BY b.department_id
     ORDER BY MAX(rh.start_date) DESC
     LIMIT 2`,
    [userId]
  );

  const deptIds = recentDepartments.map((d) => d.department_id);

  let recommended = [];
  if (deptIds.length) {
    const placeholders = deptIds.map(() => '?').join(',');
    const [rows] = await pool.query(
      `${BASE_SELECT} WHERE b.is_active = TRUE AND b.department_id IN (${placeholders}) ORDER BY b.rating DESC LIMIT 6`,
      deptIds
    );
    recommended = rows;
  } else {
    const [rows] = await pool.query(`${BASE_SELECT} WHERE b.is_active = TRUE ORDER BY b.rating DESC LIMIT 6`);
    recommended = rows;
  }

  
  const [popular] = await pool.query(
  `SELECT b.book_id, b.title, a.author_name, d.department_name,
        b.cover_color, b.cover_image,
        COUNT(ib.issue_id) AS issue_count
   FROM books b
   JOIN authors a ON b.author_id = a.author_id
   JOIN departments d ON b.department_id = d.department_id
   LEFT JOIN issued_books ib ON b.book_id = ib.book_id
   WHERE b.is_active = TRUE
   GROUP BY b.book_id, b.title, a.author_name, d.department_name, b.cover_color, b.cover_image
   ORDER BY issue_count DESC
   LIMIT 6`
);


  const [newArrivals] = await pool.query(`${BASE_SELECT} WHERE b.is_active = TRUE ORDER BY b.created_at DESC LIMIT 6`);

  const [randomPick] = await pool.query(`${BASE_SELECT} WHERE b.is_active = TRUE ORDER BY RAND() LIMIT 1`);

  res.json({
    recommended,
    based_on_recent: recommended,
    popular,
    new_arrivals: newArrivals,
    random_pick: randomPick[0] || null,
  });
});


exports.getRandomBook = wrap(async (req, res) => {
  const [rows] = await pool.query(`${BASE_SELECT} WHERE b.is_active = TRUE ORDER BY RAND() LIMIT 1`);
  res.json(rows[0] || null);
});

// ---- Administrator writes ----

function coverImage(value) {
  if (!value) return null;
  const image = String(value);
  const ok = /^data:image\/(png|jpe?g|webp|gif);base64,/.test(image) || /^(https?:\/\/|\/covers\/)[^"'\\\s]+$/.test(image);
  if (!ok || image.length > 3_500_000) throw new HttpError(400, 'Cover must be an image up to 2 MB or an http(s) image link');
  return image;
}

// Validates only the fields that were sent (all required ones when creating).
function bookFields(body, creating) {
  const has = (key) => creating || body[key] !== undefined;
  const data = {};
  if (has('title')) data.title = text(body.title, 'Title');
  if (has('isbn')) data.isbn = text(body.isbn, 'ISBN', { max: 20 });
  if (has('department_id')) data.department_id = int(body.department_id, 'Department');
  if (has('publisher')) data.publisher = text(body.publisher, 'Publisher', { max: 150, required: false });
  if (has('description')) data.description = text(body.description, 'Description', { max: 5000, required: false });
  if (has('publication_year')) {
    data.publication_year = body.publication_year === '' || body.publication_year === null || body.publication_year === undefined
      ? null : int(body.publication_year, 'Publication year', { min: 1000, max: new Date().getFullYear() + 1 });
  }
  if (has('total_copies')) data.total_copies = int(body.total_copies, 'Total copies', { min: creating ? 1 : 0, max: 10000 });
  if (!creating && body.available_copies !== undefined) {
    data.available_copies = int(body.available_copies, 'Available copies', { min: 0, max: 10000 });
  }
  if (has('cover_color')) {
    data.cover_color = body.cover_color || '#6366f1';
    if (!/^#[0-9a-fA-F]{3,8}$/.test(data.cover_color)) throw new HttpError(400, 'Cover colour is invalid');
  }
  if (has('location_code')) {
    const location = String(body.location_code || '').trim().toUpperCase();
    if (location && (!LOCATION_PATTERN.test(location) || location.length > 20)) {
      throw new HttpError(400, 'Location must use floor-section-shelf format, for example 3-B-15');
    }
    data.location_code = location || null;
  }
  // The public demo does not accept new cover images. On edit, an unchanged cover is left alone (see updateBook).
  if (creating) data.cover_image = config.isDemo ? null : coverImage(body.cover_image);
  if (!creating && body.is_active !== undefined) data.is_active = body.is_active ? 1 : 0;
  return data;
}

async function assertDepartment(conn, id) {
  const [[row]] = await conn.query('SELECT department_id FROM departments WHERE department_id = ?', [id]);
  if (!row) throw new HttpError(400, 'That department does not exist');
}

const authorName = (body) => (body.author_name === undefined ? null : text(body.author_name, 'Author name', { min: 2, max: 150 }));
const isbnError = (err) => (err.code === 'ER_DUP_ENTRY'
  ? new HttpError(409, 'A book with this ISBN already exists (it may be archived)') : err);

exports.createBook = wrap(async (req, res) => {
  const data = bookFields(req.body, true);
  const name = authorName(req.body);
  if (!name && !req.body.author_id) throw new HttpError(400, 'Author name is required');
  const requestId = req.body.request_id ? int(req.body.request_id, 'Request') : null;

  // Author and book are saved together or not at all.
  const bookId = await pool.withTransaction(async (conn) => {
    const authorId = name ? (await findOrCreateAuthor(conn, name)).author_id : int(req.body.author_id, 'Author');
    await assertDepartment(conn, data.department_id);
    const row = { ...data, author_id: authorId, available_copies: data.total_copies };
    let result;
    try {
      [result] = await conn.query('INSERT INTO books SET ?', [row]);
    } catch (err) { throw isbnError(err); }

    if (requestId) {
      const [[request]] = await conn.query(
        "SELECT teacher_id, title FROM book_requests WHERE request_id = ? AND status = 'approved' AND added_book_id IS NULL FOR UPDATE",
        [requestId]
      );
      if (request) {
        await conn.query('UPDATE book_requests SET added_book_id = ? WHERE request_id = ?', [result.insertId, requestId]);
        await notify(conn, request.teacher_id, 'Requested book added', `"${request.title}" is now in the catalogue.`, `/books/${result.insertId}`);
      }
    }
    return result.insertId;
  });
  res.status(201).json({ book_id: bookId, message: 'Book created' });
});

exports.updateBook = wrap(async (req, res) => {
  const id = int(req.params.id, 'Book');
  const body = req.body;
  const data = bookFields(body, false);
  const name = authorName(body);

  await pool.withTransaction(async (conn) => {
    const [[current]] = await conn.query('SELECT total_copies, available_copies, cover_image FROM books WHERE book_id = ? FOR UPDATE', [id]);
    if (!current) throw new HttpError(404, 'Book not found');
    const total = data.total_copies ?? current.total_copies;
    const available = data.available_copies ?? current.available_copies;
    if (available > total) throw new HttpError(400, 'Available copies cannot exceed total copies');
    if (!config.isDemo && body.cover_image !== undefined && body.cover_image !== current.cover_image) {
      data.cover_image = coverImage(body.cover_image);
    }
    if (name) data.author_id = (await findOrCreateAuthor(conn, name)).author_id;
    else if (req.body.author_id !== undefined) data.author_id = int(req.body.author_id, 'Author');
    if (data.department_id) await assertDepartment(conn, data.department_id);
    if (!Object.keys(data).length) throw new HttpError(400, 'No fields to update');
    try {
      await conn.query('UPDATE books SET ? WHERE book_id = ?', [data, id]);
    } catch (err) { throw isbnError(err); }
  });
  res.json({ message: 'Book updated' });
});

exports.deleteBook = wrap(async (req, res) => {
  const [result] = await pool.query('UPDATE books SET is_active = FALSE WHERE book_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'Book not found');
  res.json({ message: 'Book archived successfully' });
});
