const notify = (db, userId, title, body, link = null) => db.query(
  'INSERT INTO notifications (user_id, title, body, link) VALUES (?, ?, ?, ?)',
  [userId, title.slice(0, 200), body.slice(0, 2000), link]
);

module.exports = { notify };
