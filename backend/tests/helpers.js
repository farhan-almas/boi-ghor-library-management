// Tests run real server processes against throwaway databases on a LOCAL MySQL only.
// Set TEST_DB_PORT / TEST_DB_USER / TEST_DB_PASSWORD if yours differ.
const path = require('path');
const { spawn } = require('child_process');
const mysql = require('mysql2/promise');

const BACKEND = path.join(__dirname, '..');
const DB = {
  host: '127.0.0.1', // deliberately not configurable: tests drop databases
  port: Number(process.env.TEST_DB_PORT || 3307),
  user: process.env.TEST_DB_USER || 'tester',
  password: process.env.TEST_DB_PASSWORD ?? 'testpw',
};

async function freshDatabase(name) {
  if (!name.endsWith('_test')) throw new Error('Test databases must end in _test');
  const conn = await mysql.createConnection({ ...DB, allowPublicKeyRetrieval: true, dateStrings: ['DATE'] });
  await conn.query(`DROP DATABASE IF EXISTS ${name}`);
  await conn.query(`CREATE DATABASE ${name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE ${name}`);
  return conn;
}

const base = () => ({ PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, SKIP_DOTENV: 'true' });

const productionEnv = (database, extra) => ({
  ...base(), DB_MODE: 'local', DB_HOST: DB.host, DB_PORT: String(DB.port), DB_USER: DB.user,
  DB_PASSWORD: DB.password, DB_NAME: database, JWT_SECRET: 'production-test-secret-0123456789abcdef',
  TEACHER_ACCESS_CODE: 'Teach-9087', ...extra,
});

const demoEnv = (database, extra) => ({
  ...base(), APP_MODE: 'demo', DEMO_DB_HOST: DB.host, DEMO_DB_PORT: String(DB.port), DEMO_DB_USER: DB.user,
  DEMO_DB_PASSWORD: DB.password, DEMO_DB_NAME: database, DEMO_DB_SSL: 'false',
  JWT_SECRET: 'demo-test-secret-0123456789abcdefghij', ...extra,
});

function runScript(script, env, args = []) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [script, ...args], { cwd: BACKEND, env });
    let output = '';
    child.stdout.on('data', (d) => { output += d; });
    child.stderr.on('data', (d) => { output += d; });
    child.on('close', (code) => resolve({ code, output }));
  });
}

function startServer(env, port) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['server.js'], { cwd: BACKEND, env: { ...env, PORT: String(port) } });
    let logs = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error(`server did not start: ${logs}`)); }, 20000);
    const read = (d) => {
      logs += d;
      if (logs.includes('running on port')) {
        clearTimeout(timer);
        resolve({ url: `http://127.0.0.1:${port}/api`, logs: () => logs, stop: () => child.kill() });
      }
    };
    child.stdout.on('data', read);
    child.stderr.on('data', read);
    child.on('exit', () => { clearTimeout(timer); reject(new Error(logs)); });
  });
}

// Each call may use its own client address, so unrelated tests do not share rate limits.
const client = (server) => async (method, url, { token, body, ip = '10.0.0.1', headers = {} } = {}) => {
  const res = await fetch(server.url + url, {
    method,
    headers: {
      'Content-Type': 'application/json', 'X-Forwarded-For': ip,
      ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, headers: res.headers, body: text ? JSON.parse(text) : null };
};

module.exports = { DB, freshDatabase, productionEnv, demoEnv, runScript, startServer, client };
