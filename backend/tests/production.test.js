const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { freshDatabase, productionEnv, demoEnv, runScript, startServer, client } = require('./helpers');

const DBNAME = 'boighor_prod_test';
const env = productionEnv(DBNAME, { ADMIN_PASSWORD: 'Should-Not-Apply-1' });
let db; let server; let api; let before_;
const tokens = {};

const LEGACY_QUERIES = [
  'SELECT user_id,name,email,password,role FROM users ORDER BY user_id',
  'SELECT * FROM authors ORDER BY author_id',
  'SELECT * FROM books ORDER BY book_id',
  'SELECT * FROM issued_books ORDER BY issue_id',
  'SELECT reservation_id,user_id,book_id,status FROM reservations ORDER BY reservation_id',
];
const snapshot = async () => {
  const out = [];
  for (const sql of LEGACY_QUERIES) {
    const [rows] = await db.query(sql);
    out.push(rows.map((r) => { const { name_key, ...rest } = r; return JSON.stringify(rest); }));
  }
  return out;
};

before(async () => {
  // Build a library exactly as the old code would have left it.
  db = await freshDatabase(DBNAME);
  const sql = fs.readFileSync(path.join(__dirname, '..', 'db', 'baseline.sql'), 'utf8').replace(/^--.*$/gm, '');
  for (const s of sql.split(/;\s*\n/).map((x) => x.trim()).filter(Boolean)) await db.query(s);
  const hash = await bcrypt.hash('OldPass123', 10);
  await db.query(`INSERT INTO users (user_id,name,email,password,role) VALUES
    (1,'Real Admin','admin@lullpathagar.edu',?,'admin'), (2,'Old Student','Old.Student@Example.com',?,'student'),
    (3,'Promoted Stranger','stranger@example.com',?,'admin')`, [hash, hash, hash]);
  await db.query("INSERT INTO departments (department_id,department_name) VALUES (1,'Computer Science')");
  await db.query("INSERT INTO authors (author_id,author_name) VALUES (1,'George Orwell'), (2,'george orwell'), (3,'Jane Austen')");
  await db.query(`INSERT INTO books (book_id,title,isbn,author_id,department_id,total_copies,available_copies) VALUES
    (1,'Nineteen Eighty-Four','111',1,1,9,9), (2,'Animal Farm','222',2,1,1,0), (3,'Emma','333',3,1,3,3)`);
  await db.query(`INSERT INTO issued_books (issue_id,user_id,book_id,issue_date,due_date,status) VALUES
    (1,3,2,'2026-01-01','2026-01-15','active')`);
  await db.query(`INSERT INTO reservations (user_id,book_id,status) VALUES (2,2,'cancelled')`);
  before_ = await snapshot();
});
after(async () => { server?.stop(); await db?.end(); });

test('server refuses to start before the database is migrated', async () => {
  await assert.rejects(startServer(env, 5601), /not been migrated/);
});

test('preflight is read-only and reports duplicates and extra admins', async () => {
  const result = await runScript('scripts/preflight.js', env);
  assert.equal(result.code, 0, result.output);
  assert.match(result.output, /stranger@example\.com\s+<-- UNEXPECTED/);
  assert.match(result.output, /"George Orwell" \/ #2 "george orwell"/);
  assert.match(result.output, /No blockers found/);
  assert.deepEqual(await snapshot(), before_);
});

test('migration needs confirmation, keeps every existing row and can be repeated', async () => {
  const wrong = await runScript('scripts/migrate.js', env, ['--yes=something_else']);
  assert.equal(wrong.code, 1);
  for (let i = 0; i < 2; i += 1) {
    const result = await runScript('scripts/migrate.js', env, [`--yes=${DBNAME}`]);
    assert.equal(result.code, 0, result.output);
  }
  assert.deepEqual(await snapshot(), before_);
  const [keys] = await db.query('SELECT author_id, name_key FROM authors ORDER BY author_id');
  assert.deepEqual(keys.map((k) => k.name_key), ['george orwell', null, 'jane austen']);
});

test('starting the server never changes an existing admin password', async () => {
  server = await startServer(env, 5601);
  api = client(server);
  assert.deepEqual(await snapshot(), before_);
  const ok = await api('POST', '/auth/login', { body: { email: 'admin@lullpathagar.edu', password: 'OldPass123' } });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.user.role, 'admin');
  tokens.admin = ok.body.token;
  const no = await api('POST', '/auth/login', { body: { email: 'admin@lullpathagar.edu', password: 'Should-Not-Apply-1' } });
  assert.equal(no.status, 401);
});

test('an extra admin row has no admin powers', async () => {
  const login = await api('POST', '/auth/login', { body: { email: 'stranger@example.com', password: 'OldPass123' } });
  assert.equal(login.body.user.role, 'student');
  const res = await api('GET', '/admin/users', { token: login.body.token });
  assert.equal(res.status, 403);
});

test('existing mixed-case email can still sign in', async () => {
  const res = await api('POST', '/auth/login', { body: { email: 'old.student@example.com', password: 'OldPass123' } });
  assert.equal(res.status, 200);
  tokens.oldStudent = res.body.token;
});

test('student signup cannot choose a role or take a reserved email', async () => {
  const res = await api('POST', '/auth/register', { body: { name: 'Sara', email: 'Sara@Example.com', password: 'Student123', role: 'admin' } });
  assert.equal(res.status, 201);
  assert.equal(res.body.user.role, 'student');
  assert.equal(res.body.user.email, 'sara@example.com');
  tokens.student = res.body.token;
  tokens.studentId = res.body.user.user_id;
  for (const body of [
    { name: 'Fake', email: 'ADMIN@lullpathagar.edu', password: 'Student123' },
    { name: 'Weak', email: 'weak@example.com', password: 'password' },
  ]) assert.ok((await api('POST', '/auth/register', { body })).status >= 400);
});

test('teacher signup and every sign-in need the verification code', async () => {
  const who = { name: 'Prof Rahim', email: 'rahim@example.com', password: 'Teacher123' };
  const ip = '10.0.1.1';
  assert.equal((await api('POST', '/auth/register/teacher', { body: who, ip })).status, 400);
  assert.equal((await api('POST', '/auth/register/teacher', { body: { ...who, teacher_code: '1234' }, ip })).status, 403);
  const created = await api('POST', '/auth/register/teacher', { body: { ...who, teacher_code: 'Teach-9087' }, ip });
  assert.equal(created.status, 201);
  assert.equal(created.body.user.role, 'teacher');
  tokens.teacherId = created.body.user.user_id;

  const login = (extra) => api('POST', '/auth/login', { body: { email: who.email, password: who.password, ...extra }, ip });
  const noCode = await login();
  assert.equal(noCode.status, 401);
  assert.equal(noCode.body.code, 'TEACHER_CODE_REQUIRED');
  assert.equal(noCode.body.token, undefined);
  assert.equal((await login({ teacher_code: '0000' })).status, 401);
  const good = await login({ teacher_code: 'Teach-9087' });
  assert.equal(good.status, 200);
  tokens.teacher = good.body.token;
});

test('wrong teacher codes lock the account out after five tries', async () => {
  const who = { name: 'Prof Lock', email: 'lock@example.com', password: 'Teacher123' };
  await api('POST', '/auth/register/teacher', { body: { ...who, teacher_code: 'Teach-9087' }, ip: '10.0.2.1' });
  const guesses = await Promise.all(Array.from({ length: 8 }, (_, i) => api('POST', '/auth/login', {
    body: { email: who.email, password: who.password, teacher_code: `000${i}` }, ip: `10.0.2.${i + 2}`,
  })));
  assert.equal(guesses.filter((g) => g.status === 429).length, 3);
  const right = await api('POST', '/auth/login', { body: { email: who.email, password: who.password, teacher_code: 'Teach-9087' }, ip: '10.0.2.99' });
  assert.equal(right.status, 429);
});

test('teachers borrow for 30 days, students for 14, whatever the request says', async () => {
  const days = (issue) => Math.round((Date.parse(issue.due_date.slice(0, 10)) - Date.parse(issue.issue_date.slice(0, 10))) / 86400000);
  for (const [who, expected] of [['teacher', 30], ['student', 14]]) {
    const res = await api('POST', '/issues', { token: tokens[who], body: { book_id: 1, loan_days: 365, due_date: '2030-01-01', role: 'teacher' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.loan_days, expected);
    const mine = (await api('GET', '/issues', { token: tokens[who] })).body;
    assert.equal(days(mine[0]), expected);
    assert.equal(mine[0].remaining_days, expected);
    assert.equal(mine[0].status, 'active');
  }
});

test('parallel requests cannot issue the same book twice to one person', async () => {
  const results = await Promise.all(Array.from({ length: 6 }, () => api('POST', '/issues', { token: tokens.teacher, body: { book_id: 3 } })));
  assert.equal(results.filter((r) => r.status === 201).length, 1, JSON.stringify(results.map((r) => r.status)));
  const [[{ available_copies: left }]] = await db.query('SELECT available_copies FROM books WHERE book_id = 3');
  assert.equal(left, 2);
});

test('due today is not overdue; late returns are fined once', async () => {
  const [[issue]] = await db.query('SELECT issue_id FROM issued_books WHERE user_id = ? AND book_id = 1', [tokens.teacherId]);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
  await db.query('UPDATE issued_books SET due_date = ? WHERE issue_id = ?', [today, issue.issue_id]);
  let row = (await api('GET', '/issues', { token: tokens.teacher })).body.find((r) => r.issue_id === issue.issue_id);
  assert.equal(row.status, 'active');
  await db.query('UPDATE issued_books SET due_date = DATE_SUB(?, INTERVAL 3 DAY) WHERE issue_id = ?', [today, issue.issue_id]);
  row = (await api('GET', '/issues', { token: tokens.teacher })).body.find((r) => r.issue_id === issue.issue_id);
  assert.equal(row.status, 'overdue');
  assert.equal(row.fine_amount, 30);
  assert.equal((await api('PUT', `/issues/${issue.issue_id}/return`, { token: tokens.student })).status, 403);
  const returned = await api('PUT', `/issues/${issue.issue_id}/return`, { token: tokens.teacher });
  assert.equal(returned.body.fine_amount, 30);
  assert.equal((await api('PUT', `/issues/${issue.issue_id}/return`, { token: tokens.teacher })).status, 400);
});

test('people only see their own loans', async () => {
  const res = await api('GET', '/issues?all=true', { token: tokens.student });
  assert.ok(res.body.every((r) => r.user_id === tokens.studentId));
  assert.ok((await api('GET', '/issues?all=true', { token: tokens.admin })).body.length > res.body.length);
});

test('nobody but the administrator can use admin operations', async () => {
  const attempts = [
    ['GET', '/admin/users'], ['GET', '/admin/authors'], ['GET', '/admin/fines'], ['GET', '/admin/book-requests'],
    ['PUT', '/admin/book-requests/1'], ['PUT', '/admin/users/2/status'], ['PUT', '/admin/fines/1/pay'],
    ['POST', '/books'], ['PUT', '/books/1'], ['DELETE', '/books/1'], ['POST', '/departments'], ['PUT', '/departments/1'],
    ['DELETE', '/departments/1'], ['POST', '/notices'], ['DELETE', '/notices/1'], ['GET', '/analytics/admin'],
    ['GET', '/reservations/admin/queues'],
  ];
  for (const [method, url] of attempts) {
    const body = method === 'GET' ? undefined : {};
    assert.equal((await api(method, url, { body })).status, 401, `${method} ${url} anonymous`);
    for (const who of ['student', 'teacher']) {
      assert.equal((await api(method, url, { token: tokens[who], body })).status, 403, `${method} ${url} ${who}`);
    }
  }
  assert.equal((await api('PUT', `/admin/users/${tokens.studentId}/role`, { token: tokens.admin, body: { role: 'admin' } })).status, 404);
});

test('forged, edited and demo tokens are rejected', async () => {
  const claims = { user_id: 1, tv: 0, env: 'production', role: 'admin' };
  const forged = [
    jwt.sign(claims, 'dev_secret_change_me'),
    jwt.sign({ ...claims, env: 'demo' }, env.JWT_SECRET),
    jwt.sign(claims, 'demo-test-secret-0123456789abcdefghij'),
    jwt.sign(claims, null, { algorithm: 'none' }),
  ];
  for (const token of forged) assert.equal((await api('GET', '/admin/users', { token })).status, 401);
  // A valid signature claiming admin for a student still gets student rights.
  const sneaky = jwt.sign({ ...claims, user_id: tokens.studentId }, env.JWT_SECRET);
  assert.equal((await api('GET', '/admin/users', { token: sneaky })).status, 403);
  assert.equal((await api('GET', '/demo/accounts')).status, 404);
});

test('book requests: submit, approve, reject, notify', async () => {
  const request = { title: 'Deep Learning', author_name: 'Ian Goodfellow', subject: 'Computer Science', reason: 'Core text for the ML course next term' };
  assert.equal((await api('POST', '/book-requests', { token: tokens.student, body: request })).status, 403);
  assert.equal((await api('POST', '/book-requests', { token: tokens.teacher, body: { ...request, reason: '' } })).status, 400);
  const first = await api('POST', '/book-requests', { token: tokens.teacher, body: { ...request, status: 'approved' } });
  assert.equal(first.status, 201);
  assert.equal((await api('POST', '/book-requests', { token: tokens.teacher, body: { ...request, title: '  deep   LEARNING ' } })).status, 409);
  const second = await api('POST', '/book-requests', { token: tokens.teacher, body: { ...request, title: 'Other Book' } });

  let list = (await api('GET', '/admin/book-requests?status=pending', { token: tokens.admin })).body;
  assert.equal(list.length, 2);
  assert.equal(list[0].teacher_email, 'rahim@example.com');
  const review = (id, body) => api('PUT', `/admin/book-requests/${id}`, { token: tokens.admin, body });
  assert.equal((await review(second.body.request_id, { status: 'rejected' })).status, 400);
  assert.equal((await review(second.body.request_id, { status: 'rejected', admin_response: 'Already on order' })).status, 200);
  const [[{ n: books }]] = await db.query('SELECT COUNT(*) AS n FROM books');
  assert.equal((await review(first.body.request_id, { status: 'approved' })).status, 200);
  assert.equal((await review(first.body.request_id, { status: 'rejected', admin_response: 'x' })).status, 409);
  const [[{ n: after }]] = await db.query('SELECT COUNT(*) AS n FROM books');
  assert.equal(after, books, 'approval must not add a catalogue entry');

  const mine = (await api('GET', '/book-requests/mine', { token: tokens.teacher })).body;
  assert.deepEqual(mine.map((r) => r.status).sort(), ['approved', 'rejected']);
  const notes = (await api('GET', '/notifications', { token: tokens.teacher })).body;
  assert.ok(notes.some((n) => /rejected.*Already on order/.test(n.body)));
  assert.ok(notes.some((n) => n.title === 'Book request approved'));
  tokens.approvedRequest = first.body.request_id;
});

test('adding a book creates or reuses the author by name, and links the request', async () => {
  const add = (isbn, author_name, extra) => api('POST', '/books', {
    token: tokens.admin, body: { title: `T${isbn}`, isbn, author_name, department_id: 1, total_copies: 2, publication_year: '', ...extra },
  });
  const [[{ n: start }]] = await db.query('SELECT COUNT(*) AS n FROM authors');
  assert.equal((await add('901', '  Ian   Goodfellow ', { request_id: tokens.approvedRequest })).status, 201);
  assert.equal((await add('902', 'ian goodfellow')).status, 201);
  assert.equal((await add('903', 'GEORGE  ORWELL')).status, 201);
  const [[{ n: end }]] = await db.query('SELECT COUNT(*) AS n FROM authors');
  assert.equal(end, start + 1);
  const mine = (await api('GET', '/book-requests/mine', { token: tokens.teacher })).body;
  assert.ok(mine.find((r) => r.request_id === tokens.approvedRequest).added_book_id);

  // A failed book insert must not leave a new author behind.
  assert.equal((await add('901', 'Brand New Person')).status, 409);
  const [orphan] = await db.query("SELECT 1 FROM authors WHERE author_name = 'Brand New Person'");
  assert.equal(orphan.length, 0);
  assert.equal((await add('904', '   ')).status, 400);

  const parallel = await Promise.all(['905', '906', '907', '908'].map((isbn) => add(isbn, 'Parallel Writer')));
  assert.ok(parallel.every((r) => r.status === 201), JSON.stringify(parallel.map((r) => r.body)));
  const [writers] = await db.query("SELECT 1 FROM authors WHERE author_name = 'Parallel Writer'");
  assert.equal(writers.length, 1);

  const edit = await api('PUT', '/books/3', { token: tokens.admin, body: { author_name: 'jane austen', title: 'Emma (annotated)' } });
  assert.equal(edit.status, 200);
  const [[emma]] = await db.query('SELECT author_id FROM books WHERE book_id = 3');
  assert.equal(emma.author_id, 3);
});

test('a reservation can be cancelled and made again, more than once', async () => {
  for (let i = 0; i < 3; i += 1) {
    const made = await api('POST', '/reservations', { token: tokens.student, body: { book_id: 2 } });
    assert.equal(made.status, 201, JSON.stringify(made.body));
    assert.equal((await api('POST', '/reservations', { token: tokens.student, body: { book_id: 2 } })).status, 409);
    assert.equal((await api('DELETE', `/reservations/${made.body.reservation_id}`, { token: tokens.student })).status, 200);
  }
});

test('existing student features still work', async () => {
  const t = tokens.student;
  for (const url of ['/dashboard', '/analytics', '/books/explore', '/books/1', '/billing', '/dashboard/wishlist', '/reservations/reminders', '/issues']) {
    assert.equal((await api('GET', url, { token: t })).status, 200, url);
  }
  for (const url of ['/books', '/books/random', '/books/years', '/departments', '/notices']) assert.equal((await api('GET', url)).status, 200, url);
  assert.equal((await api('GET', '/books/1', { token: t })).body.loan_days, 14);
  assert.equal((await api('POST', '/dashboard/wishlist', { token: t, body: { book_id: 3 } })).status, 201);

  const [[loan]] = await db.query("SELECT issue_id FROM issued_books WHERE user_id = ? AND status = 'active'", [tokens.studentId]);
  await db.query("UPDATE issued_books SET due_date = '2026-01-01' WHERE issue_id = ?", [loan.issue_id]);
  assert.equal((await api('PUT', `/issues/${loan.issue_id}/return`, { token: t })).status, 200);
  assert.equal((await api('POST', `/issues/${loan.issue_id}/rating`, { token: t, body: { rating: 5, review: 'Good' } })).status, 200);
  const bill = (await api('GET', '/billing', { token: t })).body.history[0];
  assert.equal((await api('POST', '/billing/checkout', { token: t, body: { billing_ids: [bill.billing_id] } })).status, 200);
  assert.equal((await api('POST', `/billing/${bill.billing_id}/pay`, { token: t })).status, 400);
  // Same book, borrowed, returned, borrowed again.
  assert.equal((await api('POST', '/issues', { token: t, body: { book_id: 1 } })).status, 201);
});

test('admin manages fines, authors, departments, notices and members', async () => {
  const t = tokens.admin;
  const fines = (await api('GET', '/admin/fines', { token: t })).body;
  const open = fines.find((f) => f.payment_status !== 'paid');
  assert.equal((await api('PUT', `/admin/fines/${open.billing_id}/pay`, { token: t })).status, 200);
  assert.equal((await api('PUT', `/admin/fines/${open.billing_id}/pay`, { token: t })).status, 400);

  assert.equal((await api('PUT', '/admin/authors/3', { token: t, body: { author_name: 'George Orwell' } })).status, 409);
  assert.equal((await api('PUT', '/admin/authors/3', { token: t, body: { author_name: 'J. Austen' } })).status, 200);
  const dept = await api('POST', '/departments', { token: t, body: { department_name: 'Physics' } });
  assert.equal(dept.status, 201);
  assert.equal((await api('POST', '/departments', { token: t, body: { department_name: 'physics' } })).status, 409);
  assert.equal((await api('DELETE', `/departments/${dept.body.department_id}`, { token: t })).status, 200);
  assert.equal((await api('POST', '/notices', { token: t, body: { title: 'Hi', category: 'general' } })).status, 201);

  const users = (await api('GET', '/admin/users', { token: t })).body;
  assert.ok(users.every((u) => u.password === undefined));
  assert.ok(users.find((u) => u.email === 'stranger@example.com').extra_admin_row);
  assert.equal((await api('PUT', '/admin/users/1/status', { token: t, body: { is_active: false } })).status, 403);
  assert.equal((await api('PUT', `/admin/users/${tokens.studentId}`, { token: t, body: { name: 'Sara K', phone: '017' } })).status, 200);
  assert.equal((await api('PUT', `/admin/users/${tokens.studentId}/status`, { token: t, body: { is_active: false } })).status, 200);
  assert.equal((await api('GET', '/dashboard', { token: tokens.student })).status, 401);
  assert.equal((await api('POST', '/auth/login', { body: { email: 'sara@example.com', password: 'Student123' } })).status, 403);
  assert.equal((await api('PUT', `/admin/users/${tokens.studentId}/status`, { token: t, body: { is_active: true } })).status, 200);
  const back = await api('POST', '/auth/login', { body: { email: 'sara@example.com', password: 'Student123' } });
  tokens.student = back.body.token;
  assert.equal((await api('GET', '/analytics/admin', { token: t })).status, 200);
  assert.equal((await api('GET', '/admin/settings', { token: t })).body.teacher_loan_days, 30);
});

test('every role can change its own password, which ends other sessions', async () => {
  for (const [who, current] of [['student', 'Student123'], ['teacher', 'Teacher123'], ['admin', 'OldPass123']]) {
    const token = tokens[who];
    const change = (body) => api('PUT', '/account/password', { token, body });
    assert.equal((await change({ current_password: 'nope', new_password: 'NewPass123', confirm_password: 'NewPass123' })).status, 400);
    assert.equal((await change({ current_password: current, new_password: 'NewPass123', confirm_password: 'NewPass124' })).status, 400);
    assert.equal((await change({ current_password: current, new_password: 'short1', confirm_password: 'short1' })).status, 400);
    const done = await change({ current_password: current, new_password: 'NewPass123', confirm_password: 'NewPass123' });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    assert.equal((await api('GET', '/account/me', { token })).status, 401, 'old token');
    const me = await api('GET', '/account/me', { token: done.body.token });
    assert.equal(me.status, 200);
    assert.equal(me.body.user.password, undefined);
    tokens[who] = done.body.token;
  }
  const [[other]] = await db.query("SELECT password FROM users WHERE user_id = 2");
  assert.ok(await bcrypt.compare('OldPass123', other.password), 'other accounts untouched');

  server.stop();
  server = await startServer(env, 5602);
  api = client(server);
  const login = await api('POST', '/auth/login', { body: { email: 'admin@lullpathagar.edu', password: 'NewPass123' } });
  assert.equal(login.status, 200, 'admin password survives a restart');
});

test('changing the teacher code signs teachers out; no code switches teachers off', async () => {
  server.stop();
  server = await startServer({ ...env, TEACHER_ACCESS_CODE: 'Different-55' }, 5603);
  api = client(server);
  assert.equal((await api('GET', '/account/me', { token: tokens.teacher })).status, 401);
  server.stop();
  server = await startServer({ ...env, TEACHER_ACCESS_CODE: '1234' }, 5604);
  api = client(server);
  const res = await api('POST', '/auth/register/teacher', { body: { name: 'No', email: 'no@example.com', password: 'Teacher123', teacher_code: '1234' } });
  assert.equal(res.status, 403);
});

test('unsafe configuration is refused; CORS is limited to the listed site', async () => {
  await assert.rejects(startServer({ ...env, JWT_SECRET: 'short' }, 5605), /32 characters/);
  await assert.rejects(startServer({ ...env, APP_MODE: 'dmeo' }, 5605), /APP_MODE/);
  server.stop();
  server = await startServer({ ...env, FRONTEND_ORIGINS: 'https://library.example/' }, 5606);
  api = client(server);
  const good = await api('GET', '/health', { headers: { Origin: 'https://library.example' } });
  assert.equal(good.headers.get('access-control-allow-origin'), 'https://library.example');
  const bad = await api('GET', '/health', { headers: { Origin: 'https://evil.example' } });
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
  assert.equal((await api('POST', '/auth/forgot-password', { body: { email: 'nobody@example.com' } })).status, 200);
});

test('demo tooling refuses to touch this production database', async () => {
  const before2 = await snapshot();
  for (const args of [[], ['--reset']]) {
    const result = await runScript('scripts/seed-demo.js', demoEnv(DBNAME), args);
    assert.equal(result.code, 1);
    assert.match(result.output, /marked "production"/);
  }
  await assert.rejects(startServer(demoEnv(DBNAME), 5607), /marked "production"/);
  assert.deepEqual(await snapshot(), before2);

  // Even before the migration has marked it, a database with users is left alone.
  await db.query('DROP TABLE app_meta');
  const unmarked = await runScript('scripts/seed-demo.js', demoEnv(DBNAME), ['--reset']);
  assert.equal(unmarked.code, 1);
  assert.match(unmarked.output, /not marked as demo/);
  assert.deepEqual(await snapshot(), before2);
});
