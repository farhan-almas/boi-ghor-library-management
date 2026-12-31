const path = require('path');
const dotenv = require('dotenv');

// APP_MODE must be a real environment variable (set on Render, or by the demo scripts).
// Demo mode loads .env.demo and reads only DEMO_DB_* so it can never pick up production credentials.
const rawMode = String(process.env.APP_MODE || 'production').trim().toLowerCase();
if (!['production', 'demo'].includes(rawMode)) {
  throw new Error(`APP_MODE must be "production" or "demo" (got "${rawMode}")`);
}
const isDemo = rawMode === 'demo';
if (process.env.SKIP_DOTENV !== 'true') { // tests set this so no local .env leaks in
  dotenv.config({ path: path.join(__dirname, '..', isDemo ? '.env.demo' : '.env') });
}

const env = process.env;
const ssl = { minVersion: 'TLSv1.2' };

// Newer mysql2 refuses MySQL 8's default password exchange over an unencrypted connection.
// That is only relaxed for a database on this same computer; remote databases must use TLS.
const onThisComputer = (host) => ['localhost', '127.0.0.1', '::1'].includes(host);
const withLocalAllowance = (db) => (!db.ssl && onThisComputer(db.host) ? { ...db, allowPublicKeyRetrieval: true } : db);

function databaseConfig() {
  return withLocalAllowance(rawDatabaseConfig());
}

function rawDatabaseConfig() {
  if (isDemo) {
    for (const key of ['DEMO_DB_HOST', 'DEMO_DB_USER', 'DEMO_DB_NAME']) {
      if (!env[key]) throw new Error(`Demo mode needs ${key}`);
    }
    const sameServer = env.TIDB_HOST && env.DEMO_DB_HOST === env.TIDB_HOST;
    if (sameServer && (env.DEMO_DB_NAME === env.TIDB_DATABASE || env.DEMO_DB_USER === env.TIDB_USER)) {
      throw new Error('Demo database settings match the production TiDB settings. Refusing to start.');
    }
    return {
      host: env.DEMO_DB_HOST,
      port: Number(env.DEMO_DB_PORT || 4000),
      user: env.DEMO_DB_USER,
      password: env.DEMO_DB_PASSWORD || '',
      database: env.DEMO_DB_NAME,
      ssl: env.DEMO_DB_SSL === 'false' ? undefined : ssl,
    };
  }
  if (env.DB_MODE === 'tidb') {
    return {
      host: env.TIDB_HOST,
      port: Number(env.TIDB_PORT || 4000),
      user: env.TIDB_USER,
      password: env.TIDB_PASSWORD,
      database: env.TIDB_DATABASE || 'boi_ghor_db',
      ssl: env.TIDB_ENABLE_SSL === 'true' ? ssl : undefined,
    };
  }
  return {
    host: env.DB_HOST || 'localhost',
    port: Number(env.DB_PORT || 3306),
    user: env.DB_USER || 'root',
    password: env.DB_PASSWORD || '',
    database: env.DB_NAME || 'boi_ghor_db',
  };
}

// Demo may use the published default. The real library must choose its own code,
// otherwise teacher sign-up and sign-in stay switched off.
function teacherCode() {
  const code = String(env.TEACHER_ACCESS_CODE || '').trim();
  if (isDemo) return code || '1234';
  return code.length >= 6 && code !== '1234' ? code : null;
}

const config = {
  mode: rawMode,
  isDemo,
  port: env.PORT || 5000,
  jwtSecret: env.JWT_SECRET || '',
  teacherCode: teacherCode(),
  fineRate: Number(env.DAILY_FINE_RATE || 10),
  timezone: env.LIBRARY_TIMEZONE || 'Asia/Dhaka',
  corsOrigins: String(env.FRONTEND_ORIGINS || '').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean),
  trustProxy: Number(env.TRUST_PROXY ?? 1),
  db: databaseConfig(),
};

function assertServerConfig() {
  if (config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set to a random string of at least 32 characters');
  }
  if (!config.teacherCode) {
    console.warn('Teacher access is OFF: set TEACHER_ACCESS_CODE (6+ characters, not 1234) to enable it.');
  }
  if (!config.corsOrigins.length) {
    console.warn('FRONTEND_ORIGINS is not set, so any website may call this API. Set it to your frontend URL.');
  }
}

module.exports = { ...config, assertServerConfig };
