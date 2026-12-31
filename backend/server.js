const config = require('./config/env');
const pool = require('./config/db');
const { createApp } = require('./app');
const { assertDatabaseReady } = require('./db/migrator');
const { ensureAdmin } = require('./services/adminAccount');

async function startServer() {
  try {
    config.assertServerConfig();
    await pool.query('SELECT 1');
    // Refuses to start on an un-migrated database, or one belonging to the other mode.
    await assertDatabaseReady(pool, config.mode);
    if (config.isDemo) await require('./db/demoReset').scheduleDemoReset(pool);
    else await ensureAdmin(pool);
    createApp().listen(config.port, '0.0.0.0', () => console.log(`LULL PATHAGAR backend (${config.mode}) running on port ${config.port}`));
  } catch (err) {
    console.error('Unable to start LULL PATHAGAR backend:', err.message || err.code);
    process.exit(1);
  }
}

process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));
startServer();
