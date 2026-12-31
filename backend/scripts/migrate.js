// Adds the new tables and columns to the real database. Deletes no rows.
const config = require('../config/env');
const { migrate } = require('../db/migrator');
const { connect, confirmDatabase, run } = require('./_shared');

run(async () => {
  if (config.isDemo) throw new Error('For the demo database use "npm run seed:demo".');
  await confirmDatabase(config);
  const conn = await connect(config);
  await migrate(conn, { mode: 'production' });
  console.log('Database is up to date.');
});
