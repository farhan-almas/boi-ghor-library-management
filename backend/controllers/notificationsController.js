const pool = require('../config/db');
const { wrap } = require('../utils/http');
const { int } = require('../utils/validate');

exports.list = wrap(async (req, res) => {
  const [rows] = await pool.query(
    'SELECT notification_id, title, body, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, notification_id DESC LIMIT 30',
    [req.user.user_id]
  );
  res.json(rows);
});

exports.markAllRead = wrap(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE user_id = ?', [req.user.user_id]);
  res.json({ message: 'Notifications marked as read' });
});

exports.markRead = wrap(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE notification_id = ? AND user_id = ?',
    [int(req.params.id, 'Notification'), req.user.user_id]);
  res.json({ message: 'Notification marked as read' });
});
