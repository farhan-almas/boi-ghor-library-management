// Prepares the DEMO database: tables, then sample data. "--reset" wipes and reseeds it.
process.env.APP_MODE = 'demo';
const config = require('../config/env'); // reads .env.demo and DEMO_DB_* only
const pool = require('../config/db');
const { migrate } = require('../db/migrator');
const { prepareSeed, runSeeds } = require('../db/seeds');
const { resetDemo } = require('../db/demoReset');
const { describe, run } = require('./_shared');

run(async () => {
  console.log(`Target: ${describe(config)}`);
  const conn = await pool.getConnection();
  await migrate(conn, { mode: 'demo' }); // refuses any database that is not a demo one
  conn.release();
  if (process.argv.includes('--reset')) await resetDemo(pool);
  else {
    const context = await prepareSeed();
    await pool.withTransaction((tx) => runSeeds(tx, context));
  }
  console.log('Demo database is ready.');
});
