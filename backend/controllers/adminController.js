const pool = require('../config/db');
const config = require('../config/env');
const { LOAN_DAYS } = require('../config/constants');
const { HttpError, wrap } = require('../utils/http');
const { text, int } = require('../utils/validate');
const { adminEmail, effectiveRole, isSharedDemoAccount } = require('../utils/accounts');
const { authorKey, cleanAuthorName, findOrCreateAuthor } = require('../services/authors');

exports.getUsers = wrap(async (req, res) => {
  // Password hashes are never selected.
  const [rows] = await pool.query(
    `SELECT u.user_id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at,
            (SELECT COUNT(*) FROM issued_books i WHERE i.user_id = u.user_id AND i.status IN ('active','overdue')) AS active_loans
     FROM users u ORDER BY u.created_at DESC, u.user_id DESC`
  );
  res.json(rows.map((u) => ({
    ...u,
    role: effectiveRole(u),
    extra_admin_row: u.role === 'admin' && effectiveRole(u) !== 'admin',
    locked: isSharedDemoAccount(u.email),
  })));
});

// The administrator account is never editable from these endpoints.
async function memberById(db, id) {
  const [[user]] = await db.query('SELECT user_id, email, role FROM users WHERE user_id = ?', [int(id, 'User')]);
  if (!user) throw new HttpError(404, 'User not found');
  if (String(user.email).toLowerCase() === adminEmail) throw new HttpError(403, 'The administrator account is managed from Settings only');
  return user;
}

exports.updateUser = wrap(async (req, res) => {
  const user = await memberById(pool, req.params.id);
  const name = text(req.body.name, 'Name', { min: 2, max: 100 });
  const phone = text(req.body.phone, 'Phone', { max: 20, required: false });
  await pool.query('UPDATE users SET name = ?, phone = ? WHERE user_id = ?', [name, phone, user.user_id]);
  res.json({ message: 'Account updated' });
});

// Accounts are switched off rather than deleted, so loan and fine history survives.
exports.setUserStatus = wrap(async (req, res) => {
  if (typeof req.body.is_active !== 'boolean') throw new HttpError(400, 'is_active must be true or false');
  await pool.withTransaction(async (conn) => {
    const user = await memberById(conn, req.params.id);
    if (isSharedDemoAccount(user.email)) throw new HttpError(403, 'Shared demo logins cannot be deactivated');
    if (req.body.is_active) {
      await conn.query('UPDATE users SET is_active = 1 WHERE user_id = ?', [user.user_id]);
      return;
    }
    await conn.query('UPDATE users SET is_active = 0, token_version = token_version + 1 WHERE user_id = ?', [user.user_id]);
    await conn.query(
      "UPDATE reservations SET status = 'cancelled', active_key = NULL WHERE user_id = ? AND status IN ('queued','ready')",
      [user.user_id]
    );
  });
  res.json({ message: req.body.is_active ? 'Account reactivated' : 'Account deactivated' });
});

exports.getAuthors = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT a.author_id, a.author_name, a.biography, COUNT(b.book_id) AS book_count
     FROM authors a LEFT JOIN books b ON b.author_id = a.author_id AND b.is_active = TRUE
     GROUP BY a.author_id, a.author_name, a.biography ORDER BY a.author_name`
  );
  res.json(rows);
});

exports.createAuthor = wrap(async (req, res) => {
  const name = text(req.body.author_name, 'Author name', { min: 2, max: 150 });
  const biography = text(req.body.biography, 'Biography', { max: 5000, required: false });
  const author = await pool.withTransaction((conn) => findOrCreateAuthor(conn, name, biography));
  if (!author.created) throw new HttpError(409, 'That author already exists');
  res.status(201).json({ author_id: author.author_id, message: 'Author created' });
});

exports.updateAuthor = wrap(async (req, res) => {
  const id = int(req.params.id, 'Author');
  const name = cleanAuthorName(text(req.body.author_name, 'Author name', { min: 2, max: 150 }));
  const biography = text(req.body.biography, 'Biography', { max: 5000, required: false });
  const exists = () => new HttpError(409, 'Another author already has that name');
  await pool.withTransaction(async (conn) => {
    const [[current]] = await conn.query('SELECT author_name, name_key FROM authors WHERE author_id = ? FOR UPDATE', [id]);
    if (!current) throw new HttpError(404, 'Author not found');
    let key = current.name_key;
    if (authorKey(name) !== authorKey(current.author_name)) {
      const [others] = await conn.query('SELECT author_name FROM authors WHERE author_id != ?', [id]);
      if (others.some((o) => authorKey(o.author_name) === authorKey(name))) throw exists();
      key = authorKey(name);
    }
    try {
      await conn.query('UPDATE authors SET author_name = ?, biography = ?, name_key = ? WHERE author_id = ?', [name, biography, key, id]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw exists();
      throw err;
    }
  });
  res.json({ message: 'Author updated' });
});

exports.getSettings = (req, res) => res.json({
  student_loan_days: LOAN_DAYS.student,
  teacher_loan_days: LOAN_DAYS.teacher,
  daily_fine_rate: config.fineRate,
  timezone: config.timezone,
  teacher_access: Boolean(config.teacherCode),
  mode: config.mode,
});
