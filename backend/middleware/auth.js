const jwt = require('jsonwebtoken');
const config = require('../config/env');
const pool = require('../config/db');
const { wrap, HttpError } = require('../utils/http');
const { effectiveRole, teacherCodeStamp } = require('../utils/accounts');

const expired = () => new HttpError(401, 'Your session has ended. Please sign in again.');

// The token only says who you are. Role and account status are re-read on every request.
const authenticate = wrap(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) throw new HttpError(401, 'Please sign in');

  let payload;
  try {
    payload = jwt.verify(header.slice(7), config.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw expired();
  }
  if (payload.env !== config.mode) throw expired();

  const [[user]] = await pool.query(
    'SELECT user_id, name, email, phone, role, is_active, token_version FROM users WHERE user_id = ?',
    [payload.user_id]
  );
  if (!user || !user.is_active || user.token_version !== payload.tv) throw expired();
  if (user.role === 'teacher' && (!config.teacherCode || payload.tc !== teacherCodeStamp())) throw expired();

  req.user = { user_id: user.user_id, name: user.name, email: user.email, role: effectiveRole(user) };
  next();
});

const requireRole = (role, message) => (req, res, next) => {
  if (req.user?.role !== role) return res.status(403).json({ error: message });
  next();
};

const requireAdmin = requireRole('admin', 'Admin access required');
const requireTeacher = requireRole('teacher', 'Teacher access required');

module.exports = { authenticate, requireAdmin, requireTeacher };
