// Recovery tool for the real library's administrator. Run it yourself; it is not an API route.
const bcrypt = require('bcrypt');
const config = require('../config/env');
const { ADMIN_EMAIL } = require('../config/constants');
const { assertDatabaseReady } = require('../db/migrator');
const { newPassword } = require('../utils/validate');
const { connect, ask, confirmDatabase, run } = require('./_shared');

run(async () => {
  if (config.isDemo) throw new Error('This tool is for the real library only.');
  await confirmDatabase(config);
  const conn = await connect(config);
  await assertDatabaseReady(conn, 'production');
  const password = newPassword(process.env.NEW_ADMIN_PASSWORD || await ask('New admin password: ', { hidden: true }));
  if (!process.env.NEW_ADMIN_PASSWORD && password !== await ask('Repeat it: ', { hidden: true })) throw new Error('Passwords did not match.');
  const hash = await bcrypt.hash(password, 10);
  const [result] = await conn.query(
    "UPDATE users SET password = ?, role = 'admin', is_active = 1, token_version = token_version + 1 WHERE LOWER(email) = ?",
    [hash, ADMIN_EMAIL]
  );
  if (!result.affectedRows) {
    await conn.query("INSERT INTO users (name, email, password, role) VALUES ('Library Administrator', ?, ?, 'admin')", [ADMIN_EMAIL, hash]);
  }
  console.log(`Password set for ${ADMIN_EMAIL}. Existing sessions are signed out.`);
});
