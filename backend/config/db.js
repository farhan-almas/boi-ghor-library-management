const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: ['DATE'], // DATE columns stay as YYYY-MM-DD, free of timezone shifts
});

const RETRYABLE = new Set(['ER_LOCK_DEADLOCK']);

// Runs `work` in a transaction. A database deadlock rolls back and tries again,
// so the work must be safe to repeat. Each attempt releases its connection exactly once.
pool.withTransaction = async (work) => {
  for (let attempt = 1; ; attempt += 1) {
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      const result = await work(conn);
      await conn.commit();
      return result;
    } catch (err) {
      await conn.rollback().catch(() => {});
      if (!RETRYABLE.has(err.code) || attempt >= 3) throw err;
    } finally {
      conn.release();
    }
  }
};

module.exports = pool;
