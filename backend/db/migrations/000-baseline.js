const fs = require('fs');
const path = require('path');

// Creates the original tables on an empty database; a no-op on the existing one.
module.exports = {
  name: '000-baseline',
  async up(conn) {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'baseline.sql'), 'utf8').replace(/^--.*$/gm, '');
    for (const statement of sql.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) {
      await conn.query(statement);
    }
  },
};
