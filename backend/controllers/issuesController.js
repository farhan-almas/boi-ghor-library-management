const pool = require('../config/db');
const config = require('../config/env');
const { LOAN_DAYS } = require('../config/constants');
const { HttpError, wrap } = require('../utils/http');
const { int } = require('../utils/validate');
const { today, addDays, daysBetween } = require('../utils/dates');
const { notify } = require('../services/notifications');

exports.getIssuedBooks = wrap(async (req, res) => {
  const userId = req.user.role === 'admin' && req.query.all === 'true' ? null : req.user.user_id;
  const [rows] = await pool.query(
    `SELECT ib.issue_id, ib.issue_date, ib.due_date, ib.return_date, ib.status, ib.fine_amount,
            b.book_id, b.title, b.cover_color, a.author_name,
            br.rating AS user_rating, br.review AS user_review,
            u.user_id, u.name AS user_name, u.role AS user_role
     FROM issued_books ib
     JOIN books b ON ib.book_id = b.book_id
     JOIN authors a ON b.author_id = a.author_id
     JOIN users u ON ib.user_id = u.user_id
     LEFT JOIN book_ratings br ON br.issue_id = ib.issue_id AND br.user_id = ib.user_id
     ${userId ? 'WHERE ib.user_id = ?' : ''}
     ORDER BY ib.due_date ASC`,
    userId ? [userId] : []
  );

  const now = today();
  res.json(rows.map((row) => {
    let { status } = row;
    let fine = parseFloat(row.fine_amount);
    const remaining = daysBetween(now, row.due_date);
    if (status !== 'returned') {
      // A book is overdue only after its due date has passed.
      status = remaining < 0 ? 'overdue' : 'active';
      fine = remaining < 0 ? -remaining * config.fineRate : 0;
    }
    return { ...row, status, fine_amount: fine, remaining_days: status === 'returned' ? Math.max(0, remaining) : remaining };
  }));
});

exports.issueBook = wrap(async (req, res) => {
  const userId = req.user.user_id;
  const bookId = int(req.body.book_id, 'Book');
  // Decided by the role stored in the database; nothing in the request can change it.
  const loanDays = LOAN_DAYS[req.user.role] || LOAN_DAYS.student;
  const issueDate = today();
  const dueDate = addDays(issueDate, loanDays);

  const issueId = await pool.withTransaction(async (conn) => {
    // Locking the book first makes simultaneous requests for it wait their turn.
    const [[book]] = await conn.query('SELECT available_copies FROM books WHERE book_id = ? AND is_active = TRUE FOR UPDATE', [bookId]);
    if (!book) throw new HttpError(404, 'Book not found');
    const [existing] = await conn.query(
      "SELECT issue_id FROM issued_books WHERE user_id = ? AND book_id = ? AND status IN ('active','overdue') FOR UPDATE",
      [userId, bookId]
    );
    if (existing.length) throw new HttpError(409, 'You already have this book issued');
    if (book.available_copies < 1) throw new HttpError(400, 'No available copies of this book');

    const [result] = await conn.query(
      "INSERT INTO issued_books (user_id, book_id, issue_date, due_date, status) VALUES (?, ?, ?, ?, 'active')",
      [userId, bookId, issueDate, dueDate]
    );
    await conn.query('UPDATE books SET available_copies = available_copies - 1 WHERE book_id = ?', [bookId]);
    await conn.query(
      "UPDATE reservations SET status = 'fulfilled', active_key = NULL WHERE user_id = ? AND book_id = ? AND status IN ('queued','ready')",
      [userId, bookId]
    );
    await conn.query(
      "INSERT INTO reading_history (user_id, book_id, start_date, reading_status, progress_percent) VALUES (?, ?, ?, 'reading', 0)",
      [userId, bookId, issueDate]
    );
    return result.insertId;
  });
  res.status(201).json({ issue_id: issueId, due_date: dueDate, loan_days: loanDays, message: 'Book issued successfully' });
});

exports.returnBook = wrap(async (req, res) => {
  const issueId = int(req.params.id, 'Issue record');
  const now = today();
  const fine = await pool.withTransaction(async (conn) => {
    const [[found]] = await conn.query('SELECT user_id, book_id FROM issued_books WHERE issue_id = ?', [issueId]);
    if (!found) throw new HttpError(404, 'Issue record not found');
    if (req.user.role !== 'admin' && found.user_id !== req.user.user_id) {
      throw new HttpError(403, 'You can only return your own books');
    }
    // Same lock order as issuing (book, then loan) to avoid deadlocks.
    const [[book]] = await conn.query('SELECT title FROM books WHERE book_id = ? FOR UPDATE', [found.book_id]);
    const [[issue]] = await conn.query('SELECT due_date, status FROM issued_books WHERE issue_id = ? FOR UPDATE', [issueId]);
    if (issue.status === 'returned') throw new HttpError(400, 'Book already returned');

    const amount = Math.max(0, daysBetween(issue.due_date, now)) * config.fineRate;
    await conn.query("UPDATE issued_books SET status = 'returned', return_date = ?, fine_amount = ? WHERE issue_id = ?",
      [now, amount, issueId]);
    await conn.query(
      `UPDATE books b SET b.available_copies = GREATEST(0, b.total_copies - (
         SELECT COUNT(*) FROM issued_books active_issue
         WHERE active_issue.book_id = b.book_id AND active_issue.status IN ('active','overdue')
       )) WHERE b.book_id = ?`,
      [found.book_id]
    );
    const [[next]] = await conn.query(
      "SELECT reservation_id FROM reservations WHERE book_id = ? AND status = 'queued' ORDER BY created_at, reservation_id LIMIT 1 FOR UPDATE",
      [found.book_id]
    );
    if (next) await conn.query("UPDATE reservations SET status = 'ready', notified_at = NOW() WHERE reservation_id = ?", [next.reservation_id]);
    await conn.query(
      "UPDATE reading_history SET reading_status = 'completed', completion_date = ?, progress_percent = 100 WHERE user_id = ? AND book_id = ? AND reading_status = 'reading'",
      [now, found.user_id, found.book_id]
    );
    if (amount > 0) {
      await conn.query("INSERT INTO billing (user_id, issue_id, amount, payment_status, reason) VALUES (?, ?, ?, 'unpaid', ?)",
        [found.user_id, issueId, amount, 'Overdue fine']);
      await notify(conn, found.user_id, 'Late return fine', `A fine of ৳${amount.toFixed(2)} was added for "${book.title}".`, '/billing');
    }
    return amount;
  });
  res.json({ message: 'Book returned successfully', fine_amount: fine });
});

exports.rateReturnedBook = wrap(async (req, res) => {
  const issueId = int(req.params.id, 'Issue record');
  const rating = int(req.body.rating, 'Rating', { min: 1, max: 5 });
  const review = String(req.body.review || '').trim().slice(0, 500) || null;
  const [[issue]] = await pool.query('SELECT user_id, book_id, status FROM issued_books WHERE issue_id = ?', [issueId]);
  if (!issue) throw new HttpError(404, 'Issue record not found');
  if (req.user.role !== 'admin' && issue.user_id !== req.user.user_id) {
    throw new HttpError(403, 'You can only rate your own returned books');
  }
  if (issue.status !== 'returned') throw new HttpError(400, 'Return the book before rating it');
  await pool.query(
    `INSERT INTO book_ratings (issue_id, user_id, book_id, rating, review) VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE rating = VALUES(rating), review = VALUES(review)`,
    [issueId, issue.user_id, issue.book_id, rating, review]
  );
  await pool.query(
    'UPDATE books b SET b.rating = (SELECT ROUND(AVG(r.rating), 1) FROM book_ratings r WHERE r.book_id = b.book_id) WHERE b.book_id = ?',
    [issue.book_id]
  );
  res.json({ message: 'Thank you for rating this book', rating });
});
