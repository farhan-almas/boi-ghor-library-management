const exists = async (conn, view, column, table, name) => {
  const [rows] = await conn.query(
    `SELECT 1 FROM information_schema.${view} WHERE table_schema = DATABASE() AND table_name = ?${column ? ` AND ${column} = ?` : ''} LIMIT 1`,
    column ? [table, name] : [table]
  );
  return rows.length > 0;
};

module.exports = {
  hasTable: (conn, table) => exists(conn, 'tables', null, table),
  hasColumn: (conn, table, column) => exists(conn, 'columns', 'column_name', table, column),
  hasIndex: (conn, table, index) => exists(conn, 'statistics', 'index_name', table, index),
};
