const cleanAuthorName = (name) => String(name).normalize('NFKC').replace(/\s+/g, ' ').trim();
// Matching key: ignores case and extra spaces.
const authorKey = (name) => cleanAuthorName(name).toLowerCase().slice(0, 190);

async function findAuthor(conn, key) {
  const [[found]] = await conn.query('SELECT author_id FROM authors WHERE name_key = ?', [key]);
  if (found) return found.author_id;
  // Older rows (and duplicates left in place by the migration) have no key.
  const [unkeyed] = await conn.query('SELECT author_id, author_name FROM authors WHERE name_key IS NULL ORDER BY author_id');
  return unkeyed.find((row) => authorKey(row.author_name) === key)?.author_id;
}

async function findOrCreateAuthor(conn, name, biography = null) {
  const clean = cleanAuthorName(name);
  const key = authorKey(clean);
  const existing = await findAuthor(conn, key);
  if (existing) return { author_id: existing, created: false };
  // One atomic statement: if another request just created the same author, reuse that row.
  const [result] = await conn.query(
    `INSERT INTO authors (author_name, biography, name_key) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE author_id = LAST_INSERT_ID(author_id)`,
    [clean, biography, key]
  );
  return { author_id: result.insertId, created: true };
}

module.exports = { cleanAuthorName, authorKey, findOrCreateAuthor };
