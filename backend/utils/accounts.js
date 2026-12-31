const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { ADMIN_EMAIL, DEMO_ACCOUNTS } = require('../config/constants');

const adminEmail = config.isDemo ? DEMO_ACCOUNTS.admin.email : ADMIN_EMAIL;
const demoEmails = Object.values(DEMO_ACCOUNTS).map((a) => a.email);

// Only the one configured address can ever act as administrator.
function effectiveRole(user) {
  if (user.role === 'admin' && String(user.email).toLowerCase() !== adminEmail) return 'student';
  return user.role;
}

// The three published demo logins must stay usable for the next visitor.
const isSharedDemoAccount = (email) => config.isDemo && demoEmails.includes(String(email).toLowerCase());
const isReservedEmail = (email) => email === ADMIN_EMAIL || demoEmails.includes(email);

const sha = (value) => crypto.createHash('sha256').update(String(value)).digest();
const teacherCodeMatches = (input) => Boolean(config.teacherCode)
  && crypto.timingSafeEqual(sha(String(input).trim()), sha(config.teacherCode));
// Changing the teacher code signs every teacher out.
const teacherCodeStamp = () => crypto.createHmac('sha256', config.jwtSecret)
  .update(String(config.teacherCode)).digest('hex').slice(0, 16);

function issueToken(user) {
  const payload = { user_id: user.user_id, tv: user.token_version, env: config.mode };
  if (user.role === 'teacher') payload.tc = teacherCodeStamp();
  return jwt.sign(payload, config.jwtSecret, { expiresIn: '7d', algorithm: 'HS256' });
}

const publicUser = (user) => ({
  user_id: user.user_id, name: user.name, email: user.email, role: effectiveRole(user),
});

module.exports = {
  adminEmail, effectiveRole, isSharedDemoAccount, isReservedEmail,
  teacherCodeMatches, teacherCodeStamp, issueToken, publicUser,
};
