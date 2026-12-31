const bcrypt = require('bcrypt');
const { ADMIN_EMAIL } = require('../config/constants');
const { newPassword } = require('../utils/validate');

// Creates the administrator only when the account is missing. An existing password is never touched.
async function ensureAdmin(db) {
  const [[existing]] = await db.query('SELECT user_id, role FROM users WHERE LOWER(email) = ?', [ADMIN_EMAIL]);
  if (existing) {
    if (existing.role !== 'admin') {
      console.warn(`${ADMIN_EMAIL} exists but is not an admin. Run "npm run admin:reset-password" to restore it.`);
    }
    return;
  }
  let password;
  try {
    password = newPassword(process.env.ADMIN_PASSWORD);
  } catch (err) {
    console.warn(`No administrator account yet. Set a strong ADMIN_PASSWORD to create it. (${err.message})`);
    return;
  }
  await db.query(
    "INSERT INTO users (name, email, password, phone, role) VALUES (?, ?, ?, ?, 'admin')",
    [process.env.ADMIN_NAME || 'Library Administrator', ADMIN_EMAIL, await bcrypt.hash(password, 10), process.env.ADMIN_PHONE || null]
  );
  console.log(`Administrator account created: ${ADMIN_EMAIL}`);
}

module.exports = { ensureAdmin };
