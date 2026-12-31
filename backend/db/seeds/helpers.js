const { DEMO_ACCOUNTS } = require('../../config/constants');

const insert = (conn, table, columns, rows) => conn.query(`INSERT IGNORE INTO ${table} (${columns}) VALUES ?`, [rows]);

// Published demo logins are restored to a known state on every run.
function upsertDemoAccount(conn, id, key, hash) {
  const { name, email, role } = DEMO_ACCOUNTS[key];
  return conn.query(
    `INSERT INTO users (user_id, name, email, password, phone, role) VALUES (?, ?, ?, ?, NULL, ?)
     ON DUPLICATE KEY UPDATE name = ?, password = ?, role = ?, is_active = 1`,
    [id, name, email, hash, role, name, hash, role]
  );
}

const sampleMembers = (conn, role, people, hash) => insert(conn, 'users', 'user_id, name, email, password, role',
  people.map(([id, name]) => [id, name, `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@demo.lullpathagar.edu`, hash, role]));

module.exports = { insert, upsertDemoAccount, sampleMembers };
