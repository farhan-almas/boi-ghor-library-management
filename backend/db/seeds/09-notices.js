const { insert } = require('./helpers');

module.exports = (conn) => insert(conn, 'notices', 'notice_id, title, description, category', [
  [1, 'Welcome to the BOI GHOR demo', 'Everything here is sample data and is reset every few hours. Explore freely.', 'important'],
  [2, 'New arrivals in Computer Science', 'Updated editions of classic algorithms and systems texts are on shelf 1-A.', 'general'],
  [3, 'Campus book fair', 'Join us next month for the annual book fair with guest authors.', 'events'],
]);
