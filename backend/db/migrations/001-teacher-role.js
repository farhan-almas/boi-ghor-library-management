const { hasColumn } = require('../schemaInfo');

module.exports = {
  name: '001-teacher-role',
  async up(conn) {
    const [[role]] = await conn.query(
      "SELECT column_type AS type FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'role'"
    );
    if (!role.type.includes("'teacher'")) {
      // Keep every existing value and append the new one.
      const values = role.type.slice(role.type.indexOf('(') + 1, -1);
      await conn.query(`ALTER TABLE users MODIFY COLUMN role ENUM(${values},'teacher') DEFAULT 'student'`);
    }
    if (!await hasColumn(conn, 'users', 'token_version')) {
      await conn.query('ALTER TABLE users ADD COLUMN token_version INT NOT NULL DEFAULT 0');
    }
    if (!await hasColumn(conn, 'users', 'is_active')) {
      await conn.query('ALTER TABLE users ADD COLUMN is_active TINYINT(1) NOT NULL DEFAULT 1');
    }
  },
};
