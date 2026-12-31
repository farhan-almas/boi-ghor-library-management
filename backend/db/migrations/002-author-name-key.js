const { hasColumn, hasIndex } = require('../schemaInfo');
const { authorKey } = require('../../services/authors');

module.exports = {
  name: '002-author-name-key',
  async up(conn, log = console.log) {
    if (!await hasColumn(conn, 'authors', 'name_key')) {
      await conn.query('ALTER TABLE authors ADD COLUMN name_key VARCHAR(190) NULL');
    }
    const [rows] = await conn.query('SELECT author_id, author_name, name_key FROM authors ORDER BY author_id');
    // Compare the way the database will: ignoring case and accents.
    const same = new Intl.Collator('en', { sensitivity: 'base' }).compare;
    const taken = rows.filter((r) => r.name_key).map((r) => r.name_key);
    for (const row of rows.filter((r) => !r.name_key)) {
      const key = authorKey(row.author_name);
      if (taken.some((other) => same(other, key) === 0)) {
        log(`  duplicate author left as is: #${row.author_id} "${row.author_name}"`);
        continue;
      }
      await conn.query('UPDATE authors SET name_key = ? WHERE author_id = ?', [key, row.author_id]);
      taken.push(key);
    }
    if (!await hasIndex(conn, 'authors', 'uq_authors_name_key')) {
      await conn.query('CREATE UNIQUE INDEX uq_authors_name_key ON authors (name_key)');
    }
  },
};
