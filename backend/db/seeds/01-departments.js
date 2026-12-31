const { insert } = require('./helpers');

module.exports = (conn) => insert(conn, 'departments', 'department_id, department_name, description', [
  [1, 'Computer Science', 'Programming, algorithms and software engineering'],
  [2, 'Physics', 'Classical and modern physics'],
  [3, 'Mathematics', 'Pure and applied mathematics'],
  [4, 'Chemistry', 'Organic, inorganic and physical chemistry'],
  [5, 'Engineering', 'Mechanical, civil and electrical engineering'],
  [6, 'Economics', 'Micro and macroeconomics'],
  [7, 'Literature', 'Fiction, poetry and criticism'],
  [8, 'History', 'World and regional history'],
]);
