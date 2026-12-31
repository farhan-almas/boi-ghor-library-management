const { insert } = require('./helpers');

// Dates are relative to the seeding day, so there are always current and overdue loans.
module.exports = async (conn, { day }) => {
  const loan = (id, user, book, issued, length, returned = null, fine = 0) => [
    id, user, book, day(issued), day(issued + length), returned === null ? null : day(returned),
    returned === null ? 'active' : 'returned', fine,
  ];
  await insert(conn, 'issued_books', 'issue_id, user_id, book_id, issue_date, due_date, return_date, status, fine_amount', [
    loan(1, 2, 2, -8, 30),            // teacher, 22 days left
    loan(2, 2, 6, -38, 30),           // teacher, 8 days overdue
    loan(3, 2, 8, -70, 30, -45),      // teacher, returned on time
    loan(4, 3, 1, -5, 14),            // student, 9 days left
    loan(5, 3, 13, -20, 14),          // student, 6 days overdue
    loan(6, 3, 5, -60, 14, -41, 50),  // student, returned 5 days late, unpaid
    loan(7, 3, 14, -90, 14, -78),     // student, returned on time
    loan(8, 6, 4, -3, 14),            // the only copy of Computer Networks
    loan(9, 7, 16, -12, 14),
    loan(10, 4, 9, -25, 30),
    loan(11, 8, 15, -50, 14, -33, 30), // returned late, paid
  ]);
  await insert(conn, 'reading_history', 'history_id, user_id, book_id, start_date, completion_date, reading_status, progress_percent', [
    [1, 2, 2, day(-8), null, 'reading', 30], [2, 2, 6, day(-38), null, 'reading', 65], [3, 2, 8, day(-70), day(-45), 'completed', 100],
    [4, 3, 1, day(-5), null, 'reading', 45], [5, 3, 13, day(-20), null, 'reading', 80],
    [6, 3, 5, day(-60), day(-41), 'completed', 100], [7, 3, 14, day(-90), day(-78), 'completed', 100],
  ]);
  await insert(conn, 'billing', 'billing_id, user_id, issue_id, amount, payment_status, payment_date, reason', [
    [1, 3, 6, 50, 'unpaid', null, 'Overdue fine'],
    [2, 8, 11, 30, 'paid', day(-30), 'Overdue fine'],
  ]);
  await insert(conn, 'payments', 'payment_id, user_id, billing_id, amount, payment_method', [[1, 8, 2, 30, 'Cash at Library']]);
  await insert(conn, 'book_ratings', 'rating_id, issue_id, user_id, book_id, rating, review', [
    [1, 7, 3, 14, 5, 'Sharp and funny. Worth rereading.'],
  ]);
  await insert(conn, 'wishlist', 'wishlist_id, user_id, book_id', [[1, 3, 16], [2, 3, 2], [3, 2, 7]]);
  await insert(conn, 'reservations', 'reservation_id, user_id, book_id, status, active_key', [[1, 7, 4, 'queued', '7:4']]);
  await conn.query(`UPDATE books b SET b.available_copies = GREATEST(0, b.total_copies - (
    SELECT COUNT(*) FROM issued_books i WHERE i.book_id = b.book_id AND i.status IN ('active','overdue')))`);
};
