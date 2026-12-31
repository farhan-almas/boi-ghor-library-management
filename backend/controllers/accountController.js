const bcrypt = require('bcrypt');
const pool = require('../config/db');
const { HttpError, wrap } = require('../utils/http');
const { text, newPassword } = require('../utils/validate');
const { isSharedDemoAccount, issueToken, publicUser } = require('../utils/accounts');
const { notify } = require('../services/notifications');

async function profile(userId) {
  const [[user]] = await pool.query(
    'SELECT user_id, name, email, phone, role, token_version, created_at FROM users WHERE user_id = ?', [userId]
  );
  return { ...publicUser(user), phone: user.phone, created_at: user.created_at };
}

exports.me = wrap(async (req, res) => {
  res.json({ user: await profile(req.user.user_id), password_locked: isSharedDemoAccount(req.user.email) });
});

exports.updateProfile = wrap(async (req, res) => {
  const name = text(req.body.name, 'Name', { min: 2, max: 100 });
  const phone = text(req.body.phone, 'Phone', { max: 20, required: false });
  await pool.query('UPDATE users SET name = ?, phone = ? WHERE user_id = ?', [name, phone, req.user.user_id]);
  res.json({ message: 'Profile updated', user: await profile(req.user.user_id) });
});

exports.changePassword = wrap(async (req, res) => {
  if (isSharedDemoAccount(req.user.email)) {
    throw new HttpError(403, 'This shared demo login keeps its password so the next visitor can use it. Sign up for your own demo account to try this.');
  }
  const { current_password: current, new_password: next, confirm_password: confirm } = req.body;
  if (!current) throw new HttpError(400, 'Enter your current password');
  const [[user]] = await pool.query('SELECT password FROM users WHERE user_id = ?', [req.user.user_id]);
  // 400, not 401: a typo here must not sign the person out.
  if (!await bcrypt.compare(String(current), user.password)) throw new HttpError(400, 'Current password is incorrect');
  newPassword(next);
  if (next !== confirm) throw new HttpError(400, 'New password and confirmation do not match');
  if (next === current) throw new HttpError(400, 'Choose a password different from your current one');

  await pool.query(
    'UPDATE users SET password = ?, token_version = token_version + 1 WHERE user_id = ?',
    [await bcrypt.hash(next, 10), req.user.user_id]
  );
  await notify(pool, req.user.user_id, 'Password changed', 'Your password was changed and other sessions were signed out.', '/settings');
  const [[updated]] = await pool.query(
    'SELECT user_id, name, email, role, token_version FROM users WHERE user_id = ?', [req.user.user_id]
  );
  res.json({ message: 'Password changed. Other devices have been signed out.', token: issueToken(updated), user: publicUser(updated) });
});
