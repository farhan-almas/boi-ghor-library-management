const readline = require('readline');
const mysql = require('mysql2/promise');

const connect = (config) => mysql.createConnection({ ...config.db, dateStrings: ['DATE'] });
const describe = (config) => `${config.db.host}:${config.db.port} / database "${config.db.database}" (${config.mode})`;

function ask(question, { hidden = false } = {}) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
    if (hidden) rl._writeToOutput = () => {};
  });
}

// Anything that writes to the real database asks the operator to name it first.
async function confirmDatabase(config) {
  console.log(`Target: ${describe(config)}`);
  const flag = process.argv.find((a) => a.startsWith('--yes='));
  const typed = flag ? flag.slice(6) : await ask(`Type the database name (${config.db.database}) to continue: `);
  if (typed !== config.db.database) throw new Error('Name did not match. Nothing was changed.');
}

const run = (main) => main().then(() => process.exit(0)).catch((err) => { console.error(`\n${err.message || err.code}`); process.exit(1); });

module.exports = { connect, describe, ask, confirmDatabase, run };
