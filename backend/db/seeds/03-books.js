const { insert } = require('./helpers');

// id, title, isbn, author, department, publisher, year, copies, rating, colour, cover, shelf
const BOOKS = [
  [1, 'Clean Code', '9780132350884', 1, 1, 'Prentice Hall', 2008, 4, 4.7, '#6366f1', 'clean-code', '1-A-1'],
  [2, 'Introduction to Algorithms', '9780262033848', 2, 1, 'MIT Press', 2009, 3, 4.8, '#8b5cf6', 'computer-science', '1-A-2'],
  [3, 'Modern Operating Systems', '9780133591620', 3, 1, 'Pearson', 2014, 3, 4.5, '#3b82f6', null, '1-A-3'],
  [4, 'Computer Networks', '9780132126953', 3, 1, 'Pearson', 2010, 1, 4.4, '#06b6d4', null, '1-A-4'],
  [5, 'A Brief History of Time', '9780553380163', 4, 2, 'Bantam', 1998, 5, 4.8, '#ef4444', 'physics', '2-B-1'],
  [6, 'The Feynman Lectures on Physics', '9780465023820', 5, 2, 'Basic Books', 1964, 2, 4.9, '#ef4444', null, '2-B-2'],
  [7, 'Cosmos', '9780345539434', 6, 2, 'Ballantine', 1980, 4, 4.7, '#f97316', null, '2-B-3'],
  [8, 'Calculus: Early Transcendentals', '9781285741550', 7, 3, 'Cengage', 2015, 4, 4.2, '#a855f7', 'mathematics', '2-C-1'],
  [9, 'Linear Algebra and Its Applications', '9780321982384', 8, 3, 'Pearson', 2015, 3, 4.3, '#a855f7', null, '2-C-2'],
  [10, 'Organic Chemistry', '9780134042282', 9, 4, 'Pearson', 2016, 2, 4.0, '#f97316', 'chemistry', '3-A-1'],
  [11, 'Engineering Mechanics: Statics', '9780133918922', 10, 5, 'Pearson', 2015, 3, 4.1, '#10b981', 'engineering', '3-B-1'],
  [12, 'Principles of Economics', '9781305585126', 11, 6, 'Cengage', 2017, 4, 4.2, '#eab308', null, '3-C-1'],
  [13, '1984', '9780451524935', 12, 7, 'Signet Classic', 1949, 5, 4.9, '#ec4899', null, '4-A-1'],
  [14, 'Pride and Prejudice', '9780141439518', 13, 7, 'Penguin Classics', 1813, 4, 4.7, '#ec4899', null, '4-A-2'],
  [15, 'Things Fall Apart', '9780385474542', 14, 7, 'Anchor', 1958, 3, 4.6, '#ec4899', null, '4-A-3'],
  [16, 'Sapiens', '9780062316097', 15, 8, 'Harper', 2014, 4, 4.6, '#14b8a6', null, '4-B-1'],
];

module.exports = (conn) => insert(conn, 'books',
  'book_id, title, isbn, author_id, department_id, publisher, publication_year, total_copies, available_copies, rating, cover_color, cover_image, location_code, description',
  BOOKS.map(([id, title, isbn, author, dept, publisher, year, copies, rating, colour, cover, shelf]) => [
    id, title, isbn, author, dept, publisher, year, copies, copies, rating, colour,
    cover ? `/covers/${cover}.png` : null, shelf, `Sample catalogue entry for ${title}.`,
  ]));
