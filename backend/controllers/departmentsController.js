const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { text } = require('../utils/validate');

const fields = (body) => [
  text(body.department_name, 'Department name', { max: 100 }),
  text(body.description, 'Description', { max: 2000, required: false }),
];
const save = async (sql, params) => {
  try { return (await pool.query(sql, params))[0]; }
  catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'A department with that name already exists');
    throw err;
  }
};

exports.getAllDepartments = wrap(async (req, res) => {
  const [rows] = await pool.query(`
    SELECT d.department_id, d.department_name, d.description, COUNT(b.book_id) AS book_count
    FROM departments d
    LEFT JOIN books b ON d.department_id = b.department_id AND b.is_active = TRUE
    GROUP BY d.department_id
    ORDER BY d.department_name ASC`);
  res.json(rows);
});

exports.createDepartment = wrap(async (req, res) => {
  const result = await save('INSERT INTO departments (department_name, description) VALUES (?, ?)', fields(req.body));
  res.status(201).json({ department_id: result.insertId, message: 'Department created' });
});

exports.updateDepartment = wrap(async (req, res) => {
  const result = await save('UPDATE departments SET department_name = ?, description = ? WHERE department_id = ?',
    [...fields(req.body), req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'Department not found');
  res.json({ message: 'Department updated' });
});

exports.deleteDepartment = wrap(async (req, res) => {
  const [[count]] = await pool.query(
    'SELECT COUNT(*) AS total, COALESCE(SUM(is_active = TRUE), 0) AS active FROM books WHERE department_id = ?', [req.params.id]
  );
  if (Number(count.active) > 0) throw new HttpError(409, 'Cannot delete a department containing active books');
  if (count.total > 0) throw new HttpError(409, 'This department still holds archived books, so it cannot be deleted');
  const [result] = await pool.query('DELETE FROM departments WHERE department_id = ?', [req.params.id]);
  if (!result.affectedRows) throw new HttpError(404, 'Department not found');
  res.json({ message: 'Department deleted' });
});
