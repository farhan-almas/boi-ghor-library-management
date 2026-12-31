const crypto = require('crypto');
const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { text, int } = require('../utils/validate');
const { adminEmail } = require('../utils/accounts');
const { authorKey } = require('../services/authors');
const { notify } = require('../services/notifications');

const COLUMNS = `r.request_id, r.title, r.author_name, r.publisher, r.isbn, r.subject, r.reason, r.notes,
  r.status, r.admin_response, r.reviewed_at, r.added_book_id, r.created_at`;
const duplicate = () => new HttpError(409, 'You already have a pending request for this book');

exports.create = wrap(async (req, res) => {
  const body = req.body;
  const title = text(body.title, 'Book title');
  const author = text(body.author_name, 'Author name', { max: 150 });
  const publisher = text(body.publisher, 'Publisher', { max: 150, required: false });
  const isbn = text(body.isbn, 'ISBN', { max: 20, required: false });
  const subject = text(body.subject, 'Department or subject', { max: 100 });
  const reason = text(body.reason, 'Reason', { min: 10, max: 2000 });
  const notes = text(body.notes, 'Notes', { max: 2000, required: false });
  // Unique only while pending: the key is cleared once the request is reviewed.
  const pendingKey = crypto.createHash('sha256')
    .update(`${req.user.user_id}|${authorKey(title)}|${authorKey(author)}`).digest('hex');

  const [[{ pending }]] = await pool.query(
    "SELECT COUNT(*) AS pending FROM book_requests WHERE teacher_id = ? AND status = 'pending'", [req.user.user_id]
  );
  if (pending >= 20) throw new HttpError(429, 'You have 20 requests waiting for review. Please wait for a decision first.');

  const requestId = await pool.withTransaction(async (conn) => {
    let result;
    try {
      [result] = await conn.query(
        `INSERT INTO book_requests (teacher_id, title, author_name, publisher, isbn, subject, reason, notes, pending_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [req.user.user_id, title, author, publisher, isbn, subject, reason, notes, pendingKey]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw duplicate();
      throw err;
    }
    const [[admin]] = await conn.query('SELECT user_id FROM users WHERE LOWER(email) = ?', [adminEmail]);
    if (admin) await notify(conn, admin.user_id, 'New book request', `${req.user.name} requested "${title}".`, '/admin?tab=requests');
    return result.insertId;
  });
  res.status(201).json({ request_id: requestId, message: 'Request sent to the administrator' });
});

exports.mine = wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT ${COLUMNS} FROM book_requests r WHERE r.teacher_id = ? ORDER BY r.created_at DESC, r.request_id DESC`,
    [req.user.user_id]
  );
  res.json(rows);
});

exports.listAll = wrap(async (req, res) => {
  const status = ['pending', 'approved', 'rejected'].includes(req.query.status) ? req.query.status : null;
  const [rows] = await pool.query(
    `SELECT ${COLUMNS}, r.teacher_id, u.name AS teacher_name, u.email AS teacher_email, u.phone AS teacher_phone
     FROM book_requests r JOIN users u ON u.user_id = r.teacher_id
     ${status ? 'WHERE r.status = ?' : ''} ORDER BY r.created_at DESC, r.request_id DESC`,
    status ? [status] : []
  );
  res.json(rows);
});

// Approval never adds a catalogue entry; the administrator does that from the book form.
exports.review = wrap(async (req, res) => {
  const requestId = int(req.params.id, 'Request');
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) throw new HttpError(400, 'Choose approve or reject');
  const response = text(req.body.admin_response, status === 'rejected' ? 'Reason for rejection' : 'Response',
    { max: 2000, required: status === 'rejected' });

  await pool.withTransaction(async (conn) => {
    const [[request]] = await conn.query('SELECT teacher_id, title, status FROM book_requests WHERE request_id = ? FOR UPDATE', [requestId]);
    if (!request) throw new HttpError(404, 'Request not found');
    if (request.status !== 'pending') throw new HttpError(409, 'This request has already been reviewed');
    await conn.query(
      `UPDATE book_requests SET status = ?, admin_response = ?, reviewed_by = ?, reviewed_at = NOW(), pending_key = NULL
       WHERE request_id = ?`,
      [status, response, req.user.user_id, requestId]
    );
    await notify(conn, request.teacher_id, `Book request ${status}`,
      `"${request.title}" was ${status}.${response ? ` ${response}` : ''}`, '/request-book');
  });
  res.json({ message: `Request ${status}` });
});
