const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { int } = require('../utils/validate');
const { today, addDays } = require('../utils/dates');

exports.getMyReservation = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.reservation_id, r.book_id, r.status, r.created_at, b.title,
            (SELECT COUNT(*) + 1 FROM reservations r2 WHERE r2.book_id = r.book_id AND r2.status = 'queued' AND r2.created_at < r.created_at) AS queue_position
     FROM reservations r JOIN books b ON b.book_id = r.book_id
     WHERE r.user_id = ? AND r.book_id = ? AND r.status IN ('queued','ready')
     ORDER BY r.created_at DESC LIMIT 1`,
    [req.user.user_id, req.params.bookId]
  );
  res.json(rows[0] || null);
});

exports.createReservation = wrap(async (req, res) => {
  const bookId = int(req.body.book_id, 'Book');
  const duplicate = () => new HttpError(409, 'You already have an active reservation for this book');
  const [[book]] = await pool.query('SELECT available_copies FROM books WHERE book_id = ? AND is_active = TRUE', [bookId]);
  if (!book) throw new HttpError(404, 'Book not found');
  if (book.available_copies > 0) throw new HttpError(400, 'This book is available now — issue it instead');
  const [existing] = await pool.query("SELECT reservation_id FROM reservations WHERE user_id = ? AND book_id = ? AND status IN ('queued','ready')", [req.user.user_id, bookId]);
  if (existing.length) throw duplicate();
  try {
    const [result] = await pool.query("INSERT INTO reservations (user_id, book_id, status, active_key) VALUES (?, ?, 'queued', ?)",
      [req.user.user_id, bookId, `${req.user.user_id}:${bookId}`]);
    res.status(201).json({ reservation_id: result.insertId, message: 'You are now in the reservation queue' });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw duplicate();
    throw err;
  }
});

exports.cancelReservation = wrap(async (req, res) => {
  const [result] = await pool.query(
    "UPDATE reservations SET status = 'cancelled', active_key = NULL WHERE reservation_id = ? AND user_id = ? AND status IN ('queued','ready')",
    [int(req.params.id, 'Reservation'), req.user.user_id]
  );
  if (!result.affectedRows) throw new HttpError(404, 'Active reservation not found');
  res.json({ message: 'Reservation cancelled' });
});

exports.getReminders = wrap(async (req, res) => {
  const now = today();
  const [rows] = await pool.query(
    `SELECT ib.issue_id, ib.book_id, ib.due_date, b.title, DATEDIFF(ib.due_date, ?) AS days_remaining
     FROM issued_books ib JOIN books b ON b.book_id = ib.book_id
     WHERE ib.user_id = ? AND ib.status IN ('active','overdue') AND ib.due_date <= ?
     ORDER BY ib.due_date ASC`,
    [now, req.user.user_id, addDays(now, 3)]
  );
  const [ready] = await pool.query(
    `SELECT r.reservation_id AS issue_id, r.book_id, r.created_at AS due_date, b.title
     FROM reservations r JOIN books b ON b.book_id = r.book_id
     WHERE r.user_id = ? AND r.status = 'ready' ORDER BY r.notified_at DESC`,
    [req.user.user_id]
  );
  res.json([
    ...ready.map((row) => ({ ...row, type: 'reservation_ready', days_remaining: null })),
    ...rows.map((row) => ({ ...row, type: Number(row.days_remaining) < 0 ? 'overdue' : 'due_soon' })),
  ]);
});

exports.getAdminQueues = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT r.reservation_id, r.book_id, r.user_id, r.status, r.created_at, r.notified_at,
            b.title, b.available_copies, u.name AS user_name, u.email,
            (SELECT COUNT(*) + 1 FROM reservations r2 WHERE r2.book_id = r.book_id AND r2.status = 'queued' AND r2.created_at < r.created_at) AS queue_position
     FROM reservations r JOIN books b ON b.book_id = r.book_id JOIN users u ON u.user_id = r.user_id
     WHERE r.status IN ('queued','ready') ORDER BY r.book_id, r.created_at`);
  res.json(rows);
});
