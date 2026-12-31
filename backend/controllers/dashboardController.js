const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { int } = require('../utils/validate');
const { today, addDays, daysBetween } = require('../utils/dates');

exports.getDashboard = wrap(async (req, res) => {
  const userId = req.user.user_id;
  const now = today();

  const [[stats]] = await pool.query(
    `SELECT
       (SELECT COUNT(*) FROM issued_books WHERE user_id = ? AND status IN ('active','overdue')) AS books_issued,
       (SELECT COUNT(*) FROM reading_history WHERE user_id = ? AND reading_status = 'completed') AS books_read,
       (SELECT COUNT(*) FROM issued_books WHERE user_id = ? AND status = 'active'
          AND due_date BETWEEN ? AND ?) AS due_soon,
       (SELECT COALESCE(SUM(amount),0) FROM billing WHERE user_id = ? AND payment_status != 'paid') AS outstanding_fine`,
    [userId, userId, userId, now, addDays(now, 3), userId]
  );

  const [currentReading] = await pool.query(
    `SELECT rh.history_id, rh.progress_percent, b.book_id, b.title, b.cover_color, b.cover_image,
            a.author_name, d.department_name, ib.due_date
     FROM reading_history rh
     JOIN books b ON rh.book_id = b.book_id
     JOIN authors a ON b.author_id = a.author_id
     JOIN departments d ON b.department_id = d.department_id
     LEFT JOIN issued_books ib ON ib.user_id = rh.user_id AND ib.book_id = rh.book_id AND ib.status IN ('active','overdue')
     WHERE rh.user_id = ? AND rh.reading_status = 'reading'
     ORDER BY rh.start_date DESC LIMIT 5`,
    [userId]
  );

  const [recentlyRead] = await pool.query(
    `SELECT rh.history_id, rh.completion_date, b.book_id, b.title, b.cover_color, b.cover_image, a.author_name
     FROM reading_history rh
     JOIN books b ON rh.book_id = b.book_id
     JOIN authors a ON b.author_id = a.author_id
     WHERE rh.user_id = ? AND rh.reading_status = 'completed'
     ORDER BY rh.completion_date DESC LIMIT 5`,
    [userId]
  );

  const [upcomingDue] = await pool.query(
    `SELECT ib.issue_id, ib.due_date, ib.status, b.title
     FROM issued_books ib
     JOIN books b ON ib.book_id = b.book_id
     WHERE ib.user_id = ? AND ib.status IN ('active','overdue')
     ORDER BY ib.due_date ASC LIMIT 6`,
    [userId]
  );

  const upcoming = upcomingDue.map((row) => {
  const days = daysBetween(now, row.due_date);
  return { ...row, display_status: days < 0 ? 'Overdue' : days <= 3 ? 'Due Soon' : 'On Time' };
  });

  res.json({ stats, current_reading: currentReading, recently_read: recentlyRead, upcoming_due: upcoming });
});

exports.getWishlist = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT w.wishlist_id, b.book_id, b.title, b.cover_color, b.cover_image, a.author_name
     FROM wishlist w
     JOIN books b ON w.book_id = b.book_id
     JOIN authors a ON b.author_id = a.author_id
     WHERE w.user_id = ? AND b.is_active = TRUE
     ORDER BY w.added_at DESC`,
    [req.user.user_id]
  );
  res.json(rows);
});

exports.addToWishlist = wrap(async (req, res) => {
  const bookId = int(req.body.book_id, 'Book');
  const [[book]] = await pool.query('SELECT book_id FROM books WHERE book_id = ? AND is_active = TRUE', [bookId]);
  if (!book) throw new HttpError(404, 'Book not found');
  await pool.query('INSERT IGNORE INTO wishlist (user_id, book_id) VALUES (?, ?)', [req.user.user_id, bookId]);
  res.status(201).json({ message: 'Added to wishlist' });
});

exports.removeFromWishlist = wrap(async (req, res) => {
  const [result] = await pool.query('DELETE FROM wishlist WHERE wishlist_id = ? AND user_id = ?', [req.params.id, req.user.user_id]);
  if (!result.affectedRows) throw new HttpError(404, 'Wishlist item not found');
  res.json({ message: 'Removed from wishlist' });
});
