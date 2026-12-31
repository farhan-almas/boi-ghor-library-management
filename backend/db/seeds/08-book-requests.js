const crypto = require('crypto');
const { insert } = require('./helpers');
const { authorKey } = require('../../services/authors');

const key = (teacher, title, author) => crypto.createHash('sha256').update(`${teacher}|${authorKey(title)}|${authorKey(author)}`).digest('hex');

module.exports = async (conn) => {
  await insert(conn, 'book_requests',
    'request_id, teacher_id, title, author_name, publisher, subject, reason, status, pending_key, admin_response, reviewed_by', [
      [1, 2, 'Deep Learning', 'Ian Goodfellow', 'MIT Press', 'Computer Science',
        'Needed as the main reference for next semester’s machine learning course.', 'pending',
        key(2, 'Deep Learning', 'Ian Goodfellow'), null, null],
      [2, 2, 'Design Patterns', 'Erich Gamma', 'Addison-Wesley', 'Computer Science',
        'Students keep asking for it for their software engineering projects.', 'approved', null,
        'Approved. We will order two copies.', 1],
      [3, 2, 'A Very Short Introduction to Logic', 'Graham Priest', 'Oxford University Press', 'Mathematics',
        'Supplementary reading for the discrete mathematics class.', 'rejected', null,
        'The department already holds a comparable title in its own collection.', 1],
      [4, 4, 'Quantum Computation and Quantum Information', 'Michael Nielsen', 'Cambridge University Press', 'Physics',
        'Required for two final-year research students.', 'pending',
        key(4, 'Quantum Computation and Quantum Information', 'Michael Nielsen'), null, null],
    ]);
  await insert(conn, 'notifications', 'notification_id, user_id, title, body, link', [
    [1, 2, 'Book request approved', '"Design Patterns" was approved. We will order two copies.', '/request-book'],
    [2, 2, 'Book request rejected', '"A Very Short Introduction to Logic" was rejected.', '/request-book'],
    [3, 1, 'New book request', 'Demo Teacher requested "Deep Learning".', '/admin?tab=requests'],
  ]);
};
