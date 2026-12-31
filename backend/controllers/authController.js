const bcrypt = require('bcrypt');
const pool = require('../config/db');
const config = require('../config/env');
const { HttpError, wrap } = require('../utils/http');
const { text, email: validEmail, newPassword } = require('../utils/validate');
const { isReservedEmail, teacherCodeMatches, issueToken, publicUser } = require('../utils/accounts');
const { createCounter, TOO_MANY } = require('../middleware/rateLimit');

// Compared against when the email is unknown, so timing does not reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('no-such-account', 10);
const loginCodeByAccount = createCounter({ max: 5 });
const signupCodeByIp = createCounter({ max: 5 });
const signupCodeGlobal = createCounter({ max: 50 });

// The role is chosen by the route, never by anything in the request body.
async function createAccount(body, role) {
  const name = text(body.name, 'Name', { min: 2, max: 100 });
  const email = validEmail(body.email);
  const password = newPassword(body.password);
  const phone = text(body.phone, 'Phone', { max: 20, required: false });
  const taken = () => new HttpError(409, 'Email already registered');

  if (isReservedEmail(email)) throw taken();
  const [[existing]] = await pool.query('SELECT user_id FROM users WHERE LOWER(email) = ?', [email]);
  if (existing) throw taken();
  try {
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, ?)',
      [name, email, await bcrypt.hash(password, 10), phone, role]
    );
    const user = { user_id: result.insertId, name, email, role, token_version: 0 };
    return { token: issueToken(user), user: publicUser(user) };
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw taken();
    throw err;
  }
}

exports.register = wrap(async (req, res) => {
  res.status(201).json(await createAccount(req.body, 'student'));
});

exports.registerTeacher = wrap(async (req, res) => {
  if (!config.teacherCode) throw new HttpError(403, 'Teacher registration is not switched on yet. Please contact the library.');
  const code = String(req.body.teacher_code || '').trim();
  if (!code) throw new HttpError(400, 'Enter the teacher verification code');
  if (!signupCodeByIp.take(req.ip) || !signupCodeGlobal.take('all')) throw new HttpError(429, TOO_MANY);
  if (!teacherCodeMatches(code)) throw new HttpError(403, 'Incorrect teacher verification code');
  signupCodeByIp.refund(req.ip);
  signupCodeGlobal.refund('all');
  res.status(201).json(await createAccount(req.body, 'teacher'));
});

exports.login = wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password) throw new HttpError(400, 'Email and password are required');

  const [rows] = await pool.query(
    'SELECT user_id, name, email, password, role, is_active, token_version FROM users WHERE LOWER(email) = ? ORDER BY user_id',
    [email]
  );
  let user;
  for (const row of rows) {
    if (await bcrypt.compare(password, row.password)) { user = row; break; }
  }
  if (!rows.length) await bcrypt.compare(password, DUMMY_HASH);
  if (!user) throw new HttpError(401, 'Invalid email or password');
  if (!user.is_active) throw new HttpError(403, 'This account has been deactivated. Please contact the library.');

  if (user.role === 'teacher') {
    if (!config.teacherCode) throw new HttpError(403, 'Teacher sign-in is not switched on yet. Please contact the library.');
    const code = String(req.body.teacher_code || '').trim();
    if (!code) throw new HttpError(401, 'Enter your teacher verification code', { code: 'TEACHER_CODE_REQUIRED' });
    if (!loginCodeByAccount.take(user.user_id)) throw new HttpError(429, TOO_MANY);
    if (!teacherCodeMatches(code)) throw new HttpError(401, 'Incorrect teacher verification code', { code: 'TEACHER_CODE_REQUIRED' });
    loginCodeByAccount.refund(user.user_id);
  }
  res.json({ token: issueToken(user), user: publicUser(user) });
});

// Email delivery is simulated. The reply is identical whether or not the account exists.
exports.forgotPassword = wrap(async (req, res) => {
  validEmail(req.body.email);
  res.json({ message: 'If that email has an account, reset instructions have been simulated. To get back in, contact the library administrator.' });
});
