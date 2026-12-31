const { hasColumn, hasIndex } = require('../schemaInfo');

// The old unique key (user, book, status) also covered finished rows, so a second
// cancel or borrow of the same book failed. Only queued/ready rows need to be unique.
module.exports = {
  name: '003-reservation-active-key',
  async up(conn) {
    if (!await hasColumn(conn, 'reservations', 'active_key')) {
      await conn.query('ALTER TABLE reservations ADD COLUMN active_key VARCHAR(32) NULL');
    }
    const [active] = await conn.query(
      "SELECT reservation_id, user_id, book_id FROM reservations WHERE status IN ('queued','ready') ORDER BY reservation_id"
    );
    const taken = new Set();
    for (const row of active) {
      const key = `${row.user_id}:${row.book_id}`;
      if (taken.has(key)) continue;
      taken.add(key);
      await conn.query('UPDATE reservations SET active_key = ? WHERE reservation_id = ?', [key, row.reservation_id]);
    }
    if (!await hasIndex(conn, 'reservations', 'uq_reservations_active')) {
      await conn.query('CREATE UNIQUE INDEX uq_reservations_active ON reservations (active_key)');
    }
    // Added first so the user_id foreign key keeps an index to lean on.
    if (!await hasIndex(conn, 'reservations', 'idx_reservations_user_book')) {
      await conn.query('CREATE INDEX idx_reservations_user_book ON reservations (user_id, book_id)');
    }
    if (await hasIndex(conn, 'reservations', 'uniq_active_reservation')) {
      await conn.query('ALTER TABLE reservations DROP INDEX uniq_active_reservation');
    }
  },
};
