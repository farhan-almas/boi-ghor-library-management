const { hasTable } = require('./schemaInfo');

const MIGRATIONS = ['000-baseline', '001-teacher-role', '002-author-name-key',
  '003-reservation-active-key', '004-book-requests', '005-notifications']
  .map((name) => require(`./migrations/${name}`));

// 'production', 'demo' or null. This is what stops demo tooling touching the real library.
async function getMarker(conn) {
  if (!await hasTable(conn, 'app_meta')) return null;
  const [[row]] = await conn.query("SELECT meta_value AS v FROM app_meta WHERE meta_key = 'environment'");
  return row?.v || null;
}

async function migrate(conn, { mode, log = console.log }) {
  const marker = await getMarker(conn);
  if (marker && marker !== mode) {
    throw new Error(`This database is marked "${marker}" but you are running in "${mode}" mode. Nothing was changed.`);
  }
  if (!marker && mode === 'demo' && await hasTable(conn, 'users')) {
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM users');
    if (n > 0) throw new Error('This database already has users and is not marked as demo. Refusing to touch it.');
  }

  await conn.query('CREATE TABLE IF NOT EXISTS app_meta (meta_key VARCHAR(50) PRIMARY KEY, meta_value VARCHAR(255) NOT NULL)');
  await conn.query('CREATE TABLE IF NOT EXISTS schema_migrations (name VARCHAR(100) PRIMARY KEY, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)');
  await conn.query("INSERT IGNORE INTO app_meta (meta_key, meta_value) VALUES ('environment', ?)", [mode]);

  const [done] = await conn.query('SELECT name FROM schema_migrations');
  const applied = new Set(done.map((row) => row.name));
  for (const migration of MIGRATIONS) {
    if (applied.has(migration.name)) continue;
    log(`Applying ${migration.name}`);
    await migration.up(conn, log);
    await conn.query('INSERT INTO schema_migrations (name) VALUES (?)', [migration.name]);
  }
}

// Run at server start: wrong or un-migrated database means the server does not start.
async function assertDatabaseReady(conn, mode) {
  const marker = await getMarker(conn);
  const command = mode === 'demo' ? 'npm run seed:demo' : 'npm run migrate';
  if (!marker) throw new Error(`The database has not been migrated. Run "${command}" first.`);
  if (marker !== mode) throw new Error(`Database is marked "${marker}" but the server is in "${mode}" mode.`);
  const [done] = await conn.query('SELECT name FROM schema_migrations');
  const applied = new Set(done.map((row) => row.name));
  const missing = MIGRATIONS.filter((m) => !applied.has(m.name));
  if (missing.length) throw new Error(`Database is missing ${missing.map((m) => m.name).join(', ')}. Run "${command}".`);
}

module.exports = { migrate, getMarker, assertDatabaseReady };
