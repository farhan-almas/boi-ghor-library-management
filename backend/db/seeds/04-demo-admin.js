const { upsertDemoAccount } = require('./helpers');

module.exports = (conn, { hashes }) => upsertDemoAccount(conn, 1, 'admin', hashes.admin);
