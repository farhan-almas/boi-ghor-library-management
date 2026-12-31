const { insert } = require('./helpers');
const { authorKey } = require('../../services/authors');

const NAMES = ['Robert C. Martin', 'Thomas H. Cormen', 'Andrew S. Tanenbaum', 'Stephen Hawking', 'Richard Feynman',
  'Carl Sagan', 'James Stewart', 'David C. Lay', 'Paula Y. Bruice', 'R. C. Hibbeler', 'N. Gregory Mankiw',
  'George Orwell', 'Jane Austen', 'Chinua Achebe', 'Yuval Noah Harari'];

module.exports = (conn) => insert(conn, 'authors', 'author_id, author_name, name_key',
  NAMES.map((name, i) => [i + 1, name, authorKey(name)]));
