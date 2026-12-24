import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

// Point at an unreachable database before anything loads .env, so these tests
// can never read or write the real MongoDB.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';

const { default: mongoose } = await import('mongoose');
const { default: authRoutes } = await import('../src/routes/auth.routes.js');
const { default: careersRoutes } = await import('../src/routes/careers.routes.js');
const { default: contactRoutes } = await import('../src/routes/contact.routes.js');
const { default: enrollmentRoutes } = await import('../src/routes/enrollment.routes.js');
const { default: mockTestRoutes } = await import('../src/routes/mockTest.routes.js');
const { default: notesRoutes } = await import('../src/routes/notes.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { hashPassword, signToken, verifyPassword } = await import('../src/middleware/auth.middleware.js');
const { RETIRED_PASSWORDS } = await import('../src/config/defaultPasswords.js');

const original = db.data;
const ANSWER_FIELDS = ['correctAnswer', 'correct', 'blankAnswer', 'explanation', 'explanationHi'];
const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com`, passwordHash: hashPassword('Unique-pass-1') });
const paper = (id, resultsReleased) => ({
  id, slug: `${id}-slug`, title: id, subject: 'General', totalMarks: 2, resultsReleased,
  questions: [
    { question: 'Q1', options: ['a', 'b'], correctAnswer: 1, explanation: 'why', explanationHi: 'kyon' },
    { question: 'Q2', options: ['a', 'b'], correct: 0, blankAnswer: 'a' },
  ],
});
let server;
let base;
const tokens = {};

async function call(method, path, { as, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const hasKey = (t) => t.questions.some((q) => ANSWER_FIELDS.some((f) => q[f] !== undefined));

before(async () => {
  // In-memory fixtures only: never write to data.json
  db.save = () => {};
  const users = [user('alice', 'student'), user('bob', 'student'), user('teach', 'teacher'), user('boss', 'admin')];
  db.data = {
    ...structuredClone(original),
    users,
    courses: [{ id: 'c1', slug: 'c1', title: 'Course', price: 100 }],
    mockTests: [paper('open', true), paper('held', false)],
    enrollments: [], testAttempts: [], contacts: [], notes: [], examSessions: [], auditLogs: [],
  };
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/auth', authRoutes);
  app.use('/careers', careersRoutes);
  app.use('/contact', contactRoutes);
  app.use('/enrollments', enrollmentRoutes);
  app.use('/mock-tests', mockTestRoutes);
  app.use('/notes', notesRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('answer keys are hidden from visitors and from students who have not finished', async () => {
  for (const as of [undefined, 'alice']) {
    const list = await call('GET', '/mock-tests', { as });
    assert.equal(list.data.length, 2);
    assert.ok(list.data.every((t) => !hasKey(t)));
    for (const path of ['/mock-tests/open', '/mock-tests/open-slug', '/mock-tests/held', '/mock-tests/open?mode=take']) {
      assert.equal(hasKey((await call('GET', path, { as })).data), false, `${as} ${path}`);
    }
  }
  assert.ok(hasKey((await call('GET', '/mock-tests/held', { as: 'teach' })).data));
});

test('students see answers after submitting, only once results are released', async () => {
  for (const id of ['open', 'held']) {
    await call('POST', `/mock-tests/${id}/start`, { as: 'alice' });
    await call('POST', `/mock-tests/${id}/submit`, { as: 'alice', body: { selectedAnswers: { 0: 1, 1: 0 } } });
  }
  assert.equal(hasKey((await call('GET', '/mock-tests/open', { as: 'alice' })).data), true);
  assert.equal(hasKey((await call('GET', '/mock-tests/held', { as: 'alice' })).data), false);
  assert.equal(hasKey((await call('GET', '/mock-tests/open', { as: 'bob' })).data), false);
  assert.equal((await call('GET', '/mock-tests/open/result', { as: 'alice' })).data.score, 2);
});

test('students cannot read another student\'s results or history', async () => {
  assert.equal((await call('GET', '/mock-tests/open/result?studentId=alice@example.com', { as: 'bob' })).data, null);
  assert.equal((await call('GET', '/mock-tests/history/alice@example.com', { as: 'bob' })).status, 403);
  assert.equal((await call('GET', '/mock-tests/history/alice@example.com', { as: 'alice' })).count, 2);
  assert.equal((await call('GET', '/mock-tests/open/result?studentId=alice@example.com', { as: 'teach' })).data.score, 2);
});

test('only an admin can grant an enrollment directly', async () => {
  const body = { userId: 'alice', courseId: 'c1' };
  assert.equal((await call('POST', '/enrollments', { as: 'alice', body })).status, 403);
  assert.equal((await call('POST', '/enrollments', { as: 'boss', body })).status, 201);
});

test('a payment submission cannot touch another student\'s enrollment', async () => {
  const res = await call('POST', '/enrollments/submit-payment', {
    as: 'bob', body: { courseId: 'c1', utrNumber: '123456789012', studentEmail: 'alice@example.com' },
  });
  assert.equal(res.data.status, 'PENDING');
  assert.equal(res.data.studentEmail, 'bob@example.com');
  assert.equal(db.getEnrollmentByStudentAndCourse('alice', 'c1').status, 'APPROVED');
});

test('only an admin can approve or reject a payment', async () => {
  const { id } = db.getEnrollmentByStudentAndCourse('bob', 'c1');
  const decide = (as, body) => call('PATCH', `/enrollments/${id}/status`, { as, body });
  const status = async () => (await call('GET', '/enrollments/status?courseId=c1', { as: 'bob' }));

  assert.equal((await decide(undefined, { status: 'APPROVED' })).status, 401);
  assert.equal((await decide('bob', { status: 'APPROVED' })).status, 403);
  assert.equal((await decide('teach', { status: 'APPROVED' })).status, 403);
  assert.equal((await decide('boss', { status: 'MAYBE' })).status, 400);
  assert.equal((await status()).status, 'PENDING');

  assert.equal((await decide('boss', { status: 'REJECTED', notes: 'UTR not found' })).status, 200);
  assert.equal((await status()).enrollment.notes, 'UTR not found');

  await call('POST', '/enrollments/submit-payment', { as: 'bob', body: { courseId: 'c1', utrNumber: '210987654321' } });
  assert.equal((await status()).status, 'PENDING');
  assert.equal((await decide('boss', { status: 'APPROVED' })).status, 200);
  assert.equal((await status()).status, 'APPROVED');
  assert.equal(db.data.auditLogs.filter((l) => l.targetId === id && l.actorId === 'boss').length, 2);
});

test('contact messages and note creation need the right role', async () => {
  assert.equal((await call('GET', '/contact')).status, 401);
  assert.equal((await call('GET', '/contact', { as: 'alice' })).status, 403);
  assert.equal((await call('GET', '/contact', { as: 'boss' })).status, 200);
  const body = { title: 'T', subject: 'S' };
  assert.equal((await call('POST', '/notes', { body })).status, 401);
  assert.equal((await call('POST', '/notes', { as: 'alice', body })).status, 403);
  assert.equal((await call('POST', '/notes', { as: 'teach', body })).status, 201);
});

test('contact messages are stored, and a message that was not stored is reported', async () => {
  const body = { name: 'Visitor', email: 'visitor@example.com', message: 'Hello' };
  assert.equal((await call('POST', '/contact', { body })).status, 201);
  assert.equal((await call('GET', '/contact', { as: 'boss' })).data[0].message, 'Hello');
  assert.equal((await call('POST', '/contact', { body: { ...body, email: 'nope' } })).status, 400);
  assert.equal((await call('POST', '/contact', { body: { ...body, message: '  ' } })).status, 400);

  const { NODE_ENV } = process.env;
  try {
    process.env.NODE_ENV = 'production';
    assert.equal((await call('POST', '/contact', { body })).status, 503);
  } finally {
    if (NODE_ENV === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = NODE_ENV;
  }
  assert.equal(db.data.contacts.length, 1);
});

test('job applications need a real PDF, and only an admin can read them', async (t) => {
  const stored = [];
  t.mock.method(db, 'addJobApplication', async (entry) => { stored.push({ id: 'app_1', ...entry }); return 'app_1'; });
  t.mock.method(db, 'getJobApplications', async () => stored.map(({ resume, ...rest }) => rest));
  t.mock.method(db, 'getJobApplicationWithResume', async (id) => stored.find((a) => a.id === id) || null);

  const pdf = (bytes) => `data:application/pdf;base64,${Buffer.from(bytes).toString('base64')}`;
  const body = {
    name: 'Asha Kumar', mobile: '9999999999', department: 'English', designation: 'Faculty', campus: 'Remote',
    resume: pdf('%PDF-1.4 test'),
  };
  const apply = (patch) => call('POST', '/careers', { body: { ...body, ...patch } });
  assert.equal((await apply()).status, 201);
  assert.equal((await apply({ resume: pdf('MZ not a pdf') })).status, 400);
  assert.equal((await apply({ resume: '' })).status, 400);
  assert.equal((await apply({ mobile: '12' })).status, 400);
  assert.equal((await apply({ resume: pdf(Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(5 * 1024 * 1024)])) })).status, 400);
  assert.equal(stored.length, 1);

  assert.equal((await call('GET', '/careers')).status, 401);
  assert.equal((await call('GET', '/careers', { as: 'alice' })).status, 403);
  assert.equal((await call('GET', '/careers', { as: 'teach' })).status, 403);
  assert.equal((await call('GET', '/careers', { as: 'boss' })).data[0].name, 'Asha Kumar');
  assert.equal((await call('GET', '/careers/app_1/resume', { as: 'alice' })).status, 403);
  const file = await fetch(`${base}/careers/app_1/resume`, { headers: { Authorization: `Bearer ${tokens.boss}` } });
  assert.equal(file.headers.get('content-type'), 'application/pdf');
  assert.equal(await file.text(), '%PDF-1.4 test');
});

test('a job application is refused when the database is not connected', async () => {
  const resume = `data:application/pdf;base64,${Buffer.from('%PDF-1.4').toString('base64')}`;
  const body = { name: 'Asha', mobile: '9999999999', department: 'a', designation: 'b', campus: 'c', resume };
  assert.equal((await call('POST', '/careers', { body })).status, 503);
});

test('changing the password signs out other devices and keeps this one', async () => {
  const carol = { ...user('carol', 'student'), passwordHash: hashPassword('Old-pass-1') };
  db.data.users.push(carol);
  tokens.carol = signToken(carol);
  await new Promise((resolve) => setTimeout(resolve, 5));
  const changed = await call('POST', '/auth/change-password', { as: 'carol', body: { currentPassword: 'Old-pass-1', newPassword: 'New-pass-22' } });
  assert.equal(changed.status, 200);
  assert.equal((await call('GET', '/auth/me', { as: 'carol' })).status, 401);
  tokens.carol = changed.token;
  assert.equal((await call('GET', '/auth/me', { as: 'carol' })).status, 200);
});

test('a new test cannot take the address of an existing one', async () => {
  const body = { title: 'Held', slug: 'held', questions: structuredClone(paper('x', false).questions) };
  const made = await call('POST', '/mock-tests', { as: 'teach', body });
  assert.equal(made.status, 201);
  assert.notEqual(made.data.slug, 'held');
  assert.equal(db.getMockTestById('held').id, 'held');
});

test('an update reaches the test with that id, not one whose slug matches it', () => {
  db.data.mockTests.unshift({ ...paper('decoy', false), slug: 'open' }); // as an older test could have been saved
  db.updateMockTest('open', { title: 'Changed' });
  assert.equal(db.data.mockTests.find((t) => t.id === 'open').title, 'Changed');
  assert.equal(db.data.mockTests.find((t) => t.id === 'decoy').title, 'decoy');
});

test('the old default passwords do not work in production and can be replaced', async () => {
  const [oldAdmin] = RETIRED_PASSWORDS;
  const env = { ...process.env };
  db.data.users.push({ ...user('adm_1', 'admin'), passwordHash: hashPassword(oldAdmin) });
  const login = (password) => call('POST', '/auth/login', { body: { email: 'adm_1@example.com', password } });
  try {
    process.env.NODE_ENV = 'production';
    delete process.env.INITIAL_ADMIN_PASSWORD;
    db.replaceRetiredPasswords();
    assert.equal((await login(oldAdmin)).status, 401);

    process.env.INITIAL_ADMIN_PASSWORD = 'A-new-long-secret';
    db.replaceRetiredPasswords();
    assert.equal((await login('A-new-long-secret')).status, 200);

    // A password the owner chose later is never overwritten
    db.updateUser('adm_1', { passwordHash: hashPassword('Owner-choice-9') });
    db.replaceRetiredPasswords();
    assert.ok(verifyPassword('Owner-choice-9', db.getUserById('adm_1').passwordHash));

    const reuse = await call('POST', '/auth/register', { body: { name: 'N', email: 'n@example.com', password: oldAdmin } });
    assert.equal(reuse.status, 400);
  } finally {
    process.env = env;
  }
});
