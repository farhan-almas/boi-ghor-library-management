const { upsertDemoAccount, sampleMembers } = require('./helpers');

module.exports = async (conn, { hashes, unusable }) => {
  await upsertDemoAccount(conn, 3, 'student', hashes.student);
  await sampleMembers(conn, 'student', [[6, 'Nadia Sultana'], [7, 'Tanvir Ahmed'], [8, 'Rafi Chowdhury']], unusable);
};
