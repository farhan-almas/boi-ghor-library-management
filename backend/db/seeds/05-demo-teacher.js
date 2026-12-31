const { upsertDemoAccount, sampleMembers } = require('./helpers');

module.exports = async (conn, { hashes, unusable }) => {
  await upsertDemoAccount(conn, 2, 'teacher', hashes.teacher);
  await sampleMembers(conn, 'teacher', [[4, 'Farzana Karim'], [5, 'Imtiaz Hossain']], unusable);
};
