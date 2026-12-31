// READ ONLY. Reports what the migration will find. Runs SELECT statements and nothing else.
const fs = require('fs');
const path = require('path');
const config = require('../config/env');
const { getMarker } = require('../db/migrator');
const { authorKey } = require('../services/authors');
const { ADMIN_EMAIL } = require('../config/constants');
const { connect, describe, run } = require('./_shared');

function expectedColumns() {
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'baseline.sql'), 'utf8');
  const skip = /^(FOREIGN|UNIQUE|INDEX|KEY|PRIMARY|CONSTRAINT)\b/i;
  return [...sql.matchAll(/CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\n\) ENGINE/g)].map(([, table, body]) => ({
    table,
    columns: body.split('\n').map((l) => l.trim()).filter((l) => l && !skip.test(l)).map((l) => l.split(/\s+/)[0]),
  }));
}

run(async () => {
  console.log(`Checking ${describe(config)} (read only)\n`);
  const conn = await connect(config);
  const q = async (sql, params) => (await conn.query(sql, params))[0];
  const [{ version }] = await q('SELECT VERSION() AS version');
  console.log(`Server version: ${version}`);
  console.log(`Environment marker: ${await getMarker(conn) || 'none yet'}`);

  const columns = await q(`SELECT table_name AS t, column_name AS c, collation_name AS coll
    FROM information_schema.columns WHERE table_schema = DATABASE()`);
  const have = new Set(columns.map((r) => `${r.t}.${r.c}`.toLowerCase()));
  const problems = [];
  console.log('\nTables:');
  for (const { table, columns: wanted } of expectedColumns()) {
    if (!columns.some((r) => r.t.toLowerCase() === table)) { problems.push(`table ${table} is missing`); continue; }
    const [{ n }] = await q('SELECT COUNT(*) AS n FROM ??', [table]);
    console.log(`  ${table}: ${n} rows`);
    for (const c of wanted) if (!have.has(`${table}.${c}`.toLowerCase())) problems.push(`column ${table}.${c} is missing`);
  }
  if (have.has('users.email')) {
    console.log(`\nEmail collation: ${columns.find((r) => r.t === 'users' && r.c === 'email')?.coll}`);
    const admins = await q("SELECT user_id, email, created_at FROM users WHERE role = 'admin'");
    console.log('Accounts with the admin role:');
    for (const a of admins) console.log(`  #${a.user_id} ${a.email}${a.email.toLowerCase() === ADMIN_EMAIL ? '' : '   <-- UNEXPECTED: will lose admin powers'}`);
    if (!admins.some((a) => a.email.toLowerCase() === ADMIN_EMAIL)) console.log(`  WARNING: ${ADMIN_EMAIL} is not an admin here`);
    const dupes = await q('SELECT LOWER(email) AS email, COUNT(*) AS n FROM users GROUP BY LOWER(email) HAVING COUNT(*) > 1');
    console.log(`Duplicate emails (ignoring case): ${dupes.length ? dupes.map((d) => d.email).join(', ') : 'none'}`);
  }
  if (have.has('authors.author_name')) {
    const seen = new Map();
    for (const a of await q('SELECT author_id, author_name FROM authors')) {
      const key = authorKey(a.author_name);
      seen.set(key, [...(seen.get(key) || []), `#${a.author_id} "${a.author_name}"`]);
    }
    const dupes = [...seen.values()].filter((v) => v.length > 1);
    console.log(`Duplicate authors (kept as they are): ${dupes.length ? '' : 'none'}`);
    dupes.forEach((d) => console.log(`  ${d.join(' / ')}`));
  }
  console.log(problems.length ? `\nSTOP - send me this output before migrating:\n  ${problems.join('\n  ')}` : '\nNo blockers found. Ready to migrate.');
});
