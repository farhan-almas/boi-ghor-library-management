// Sample data for the DEMO database only. Fixed ids + INSERT IGNORE make every seed safe to repeat.
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const { DEMO_ACCOUNTS } = require('../../config/constants');
const { today, addDays } = require('../../utils/dates');

const STEPS = ['01-departments', '02-authors', '03-books', '04-demo-admin', '05-demo-teacher', '06-demo-student',
  '07-borrowing', '08-book-requests', '09-notices'].map((name) => require(`./${name}`));

async function prepareSeed() {
  const hashes = {};
  for (const [key, account] of Object.entries(DEMO_ACCOUNTS)) hashes[key] = await bcrypt.hash(account.password, 10);
  // Background sample members get a random password nobody knows.
  const unusable = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
  const now = today();
  return { hashes, unusable, now, day: (offset) => addDays(now, offset) };
}

async function runSeeds(conn, context) {
  for (const seed of STEPS) await seed(conn, context);
}

module.exports = { prepareSeed, runSeeds };
