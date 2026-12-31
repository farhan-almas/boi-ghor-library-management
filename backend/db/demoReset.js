const { getMarker } = require('./migrator');
const { prepareSeed, runSeeds } = require('./seeds');

const RESET_HOURS = 6;
// Children before parents.
const TABLES = ['payments', 'billing', 'book_ratings', 'issued_books', 'reading_history', 'wishlist', 'reservations',
  'notifications', 'book_requests', 'books', 'authors', 'departments', 'notices', 'users'];

// Wipes and reseeds the DEMO database. Checks the marker on the very connection doing the deleting.
async function resetDemo(pool) {
  const context = await prepareSeed();
  await pool.withTransaction(async (conn) => {
    if (await getMarker(conn) !== 'demo') throw new Error('Refusing to reset: this database is not marked as demo');
    for (const table of TABLES) await conn.query(`DELETE FROM ${table}`);
    await runSeeds(conn, context);
    await conn.query("REPLACE INTO app_meta (meta_key, meta_value) VALUES ('last_reset', ?)", [String(Date.now())]);
  });
}

async function resetIfStale(pool) {
  const [[row]] = await pool.query("SELECT meta_value AS v FROM app_meta WHERE meta_key = 'last_reset'");
  if (row && Date.now() - Number(row.v) < RESET_HOURS * 3600 * 1000) return false;
  await resetDemo(pool);
  console.log('Demo data reset');
  return true;
}

// Also covers hosts that sleep: the check runs again when the server wakes.
async function scheduleDemoReset(pool) {
  await resetIfStale(pool);
  setInterval(() => resetIfStale(pool).catch((err) => console.error('Demo reset failed:', err.message)), 10 * 60 * 1000).unref();
}

module.exports = { resetDemo, resetIfStale, scheduleDemoReset };
