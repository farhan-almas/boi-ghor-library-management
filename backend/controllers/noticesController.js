const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { text } = require('../utils/validate');

const CATEGORIES = ['important', 'general', 'events'];
const fields = (body) => {
  const category = body.category || 'general';
  if (!CATEGORIES.includes(category)) throw new HttpError(400, 'Choose a valid notice category');
  return [
    text(body.title, 'Title'),
    text(body.description, 'Description', { max: 5000, required: false }),
    category,
  ];
};

exports.getNotices = wrap(async (req, res) => {
  const { category } = req.query;
  const filtered = category && category !== 'all';
  const [rows] = await pool.query(
    `SELECT * FROM notices WHERE is_active = TRUE ${filtered ? 'AND category = ?' : ''} ORDER BY created_at DESC`,
    filtered ? [String(category)] : []
  );
  res.json(rows);
});

exports.createNotice = wrap(async (req, res) => {
  const [result] = await pool.query('INSERT INTO notices (title, description, category) VALUES (?, ?, ?)', fields(req.body));
  res.status(201).json({ notice_id: result.insertId, message: 'Notice created' });
});

exports.updateNotice = wrap(async (req, res) => {
  const active = req.body.is_active === undefined ? true : Boolean(req.body.is_active);
  const [result] = await pool.query('UPDATE notices SET title = ?, description = ?, category = ?, is_active = ? WHERE notice_id = ?',
    [...fields(req.body), active, req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'Notice not found');
  res.json({ message: 'Notice updated' });
});

exports.deleteNotice = wrap(async (req, res) => {
  const [result] = await pool.query('UPDATE notices SET is_active = FALSE WHERE notice_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'Notice not found');
  res.json({ message: 'Notice archived' });
});
