const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { freshDatabase, productionEnv, demoEnv, runScript, startServer, client } = require('./helpers');

const DBNAME = 'boighor_demo_test';
const PROD = 'boighor_side_test';
const env = demoEnv(DBNAME);
let db; let demo; let api; let prod; let prodDb;
const tokens = {};

const counts = async () => {
  const out = {};
  for (const t of ['users', 'books', 'authors', 'departments', 'issued_books', 'book_requests', 'billing', 'notifications']) {
    [[{ n: out[t] }]] = await db.query(`SELECT COUNT(*) AS n FROM ${t}`);
  }
  return out;
};
const signIn = async (role, password, extra) => api('POST', '/auth/login', {
  body: { email: `demo.${role}@lullpathagar.edu`, password, ...extra }, ip: `10.1.0.${role.length}`,
});

before(async () => {
  db = await freshDatabase(DBNAME);
  prodDb = await freshDatabase(PROD);
});
after(async () => { demo?.stop(); prod?.stop(); await db?.end(); await prodDb?.end(); });

test('seeding twice creates no duplicates', async () => {
  let result = await runScript('scripts/seed-demo.js', env);
  assert.equal(result.code, 0, result.output);
  const first = await counts();
  assert.equal(first.books, 16);
  result = await runScript('scripts/seed-demo.js', env);
  assert.equal(result.code, 0, result.output);
  assert.deepEqual(await counts(), first);
});

test('all three demo logins work', async () => {
  demo = await startServer(env, 5611);
  api = client(demo);
  tokens.admin = (await signIn('admin', 'DemoAdmin@2026')).body.token;
  tokens.student = (await signIn('student', 'DemoStudent@2026')).body.token;
  assert.equal((await signIn('teacher', 'DemoTeacher@2026')).status, 401);
  tokens.teacher = (await signIn('teacher', 'DemoTeacher@2026', { teacher_code: '1234' })).body.token;
  assert.ok(tokens.admin && tokens.student && tokens.teacher);
  assert.equal((await api('GET', '/demo/accounts')).body.accounts.length, 3);
  assert.equal((await api('GET', '/health')).body.mode, 'demo');
});

test('demo portal features respond with sample data', async () => {
  for (const url of ['/admin/users', '/admin/authors', '/admin/fines', '/admin/book-requests', '/admin/settings',
    '/analytics/admin', '/issues?all=true', '/reservations/admin/queues']) {
    const res = await api('GET', url, { token: tokens.admin });
    assert.equal(res.status, 200, url);
  }
  const loans = (await api('GET', '/issues', { token: tokens.teacher })).body;
  assert.ok(loans.some((l) => l.status === 'overdue') && loans.some((l) => l.status === 'active'));
  assert.equal((await api('POST', '/issues', { token: tokens.teacher, body: { book_id: 7 } })).body.loan_days, 30);
  assert.equal((await api('POST', '/issues', { token: tokens.student, body: { book_id: 7 } })).body.loan_days, 14);
  const req = { title: 'New', author_name: 'Someone', subject: 'Physics', reason: 'Needed for a new course module' };
  assert.equal((await api('POST', '/book-requests', { token: tokens.teacher, body: req })).status, 201);
});

test('shared demo logins cannot be locked out, and images are not accepted', async () => {
  const body = { current_password: 'DemoAdmin@2026', new_password: 'Changed123', confirm_password: 'Changed123' };
  for (const who of ['admin', 'teacher', 'student']) assert.equal((await api('PUT', '/account/password', { token: tokens[who], body })).status, 403);
  assert.equal((await api('PUT', '/admin/users/3/status', { token: tokens.admin, body: { is_active: false } })).status, 403);
  const added = await api('POST', '/books', {
    token: tokens.admin, body: { title: 'x', isbn: 'demo-1', author_name: 'X Y', department_id: 1, total_copies: 1, cover_image: 'https://example.com/x.png' },
  });
  assert.equal(added.status, 201);
  const [[book]] = await db.query('SELECT cover_image FROM books WHERE book_id = ?', [added.body.book_id]);
  assert.equal(book.cover_image, null);
  // A visitor's own account can change its password.
  const own = await api('POST', '/auth/register', { body: { name: 'Visitor', email: 'v@example.com', password: 'Visitor123' } });
  const changed = await api('PUT', '/account/password', { token: own.body.token, body: { current_password: 'Visitor123', new_password: 'Visitor456', confirm_password: 'Visitor456' } });
  assert.equal(changed.status, 200);
});

test('demo and production share nothing: tokens and accounts do not cross', async () => {
  const prodEnv = productionEnv(PROD, { ADMIN_PASSWORD: 'Prod-Admin-9981' });
  assert.equal((await runScript('scripts/migrate.js', prodEnv, [`--yes=${PROD}`])).code, 0);
  prod = await startServer(prodEnv, 5612);
  const live = client(prod);
  for (const token of Object.values(tokens)) assert.equal((await live('GET', '/account/me', { token })).status, 401);
  assert.equal((await live('POST', '/auth/login', { body: { email: 'demo.admin@lullpathagar.edu', password: 'DemoAdmin@2026' } })).status, 401);
  // Demo addresses are reserved on the real site too, so they can never be claimed there.
  assert.equal((await live('POST', '/auth/register', { body: { name: 'Demo', email: 'demo.admin@lullpathagar.edu', password: 'Visitor123' } })).status, 409);
  const owner = await live('POST', '/auth/login', { body: { email: 'admin@lullpathagar.edu', password: 'Prod-Admin-9981' } });
  assert.equal(owner.body.user.role, 'admin');
  assert.equal((await api('GET', '/admin/users', { token: owner.body.token })).status, 401);
  const [[{ n }]] = await prodDb.query('SELECT COUNT(*) AS n FROM books');
  assert.equal(n, 0, 'nothing done in the demo reached production');
});

test('reset restores the sample data and keeps demo sessions working', async () => {
  const result = await runScript('scripts/seed-demo.js', env, ['--reset']);
  assert.equal(result.code, 0, result.output);
  const now = await counts();
  assert.equal(now.books, 16);
  assert.equal(now.users, 8);
  assert.equal((await api('GET', '/account/me', { token: tokens.admin })).status, 200);
});
