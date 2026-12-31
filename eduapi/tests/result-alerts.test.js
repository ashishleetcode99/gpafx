import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { computeTalentIndex, hasScore } from '../../src/utils/talentIndex.js';

// Point at an unreachable database before anything loads .env, so these tests
// can never read or write the real MongoDB.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';

// dbStore writes data.json while loading, so stub the write before importing it
const { default: fs } = await import('node:fs');
fs.writeFileSync = () => {};

const { default: mongoose } = await import('mongoose');
const { default: mockTestRoutes } = await import('../src/routes/mockTest.routes.js');
const { default: notificationRoutes } = await import('../src/routes/notification.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com` });
const users = [user('asha', 'student'), user('bala', 'student'), user('boss', 'admin')];
const tokens = {};
let server;
let base;

async function call(method, path, as, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const minutesAgo = (n) => new Date(Date.now() - n * 60000).toISOString();
const took = (id, submittedAt) => db.data.testAttempts.unshift({ id: `a_${id}_${submittedAt}`, testId: 't1', studentId: `${id}@example.com`, score: 1, accuracy: 50, submittedAt });
const release = (released) => call('PATCH', '/mock-tests/t1/release-results', 'boss', { released });
const alerts = async (as) => (await call('GET', '/notifications', as)).data.length;
const oldAlert = (id, createdAt) => db.data.notifications.unshift({
  id, title: 'Exam Results Released: Paper', message: 'm', category: 'exams', targetAudience: 'students', actionUrl: '/mock-tests/t1/result', readBy: [], createdAt,
});

before(async () => {
  db.save = () => {};
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json());
  app.use('/mock-tests', mockTestRoutes);
  app.use('/notifications', notificationRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => {
  db.data = {
    users, courses: [], enrollments: [], notifications: [], auditLogs: [], examSessions: [], testAttempts: [],
    mockTests: [{ id: 't1', slug: 't1', title: 'Paper', totalMarks: 2, resultsReleased: false, questions: [] }],
  };
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('releasing a test nobody has taken sends no alert', async () => {
  assert.equal((await release(true)).status, 200);
  assert.equal(db.data.notifications.length, 0);
});

test('only a student with a released result is told, once', async () => {
  took('asha', minutesAgo(5));
  assert.equal((await call('PATCH', '/mock-tests/t1/release-results', 'asha', { released: true })).status, 403);
  await release(true);
  await release(true);
  assert.equal(await alerts('asha'), 1);
  assert.equal(await alerts('bala'), 0);
  assert.equal(await alerts(), 0);

  await release(false);
  assert.equal(await alerts('asha'), 0);
  await release(true);
  assert.equal(await alerts('asha'), 1);
});

test('alerts already saved before a student took the test stay hidden', async () => {
  oldAlert('n1', minutesAgo(60));
  oldAlert('n2', minutesAgo(59));
  db.data.mockTests[0].resultsReleased = true;
  assert.equal(await alerts('asha'), 0);
  took('asha', minutesAgo(30));
  assert.equal(await alerts('asha'), 0);

  await release(false);
  await release(true);
  assert.equal(await alerts('asha'), 1);
});

test('an attempt with a held result does not turn the Talent Index into NaN', () => {
  const index = (history, resourcesOpened = false) => computeTalentIndex({ history, resourcesOpened, streak: 1, profileExtra: {} });
  const held = { testId: 't1', totalMarks: 2, pendingRelease: true };
  assert.equal(hasScore(held), false);
  assert.equal(index([held]).total, 4);
  // The held attempt does not pull the average of the released one down
  assert.equal(index([held, { testId: 't2', accuracy: 80 }]).total, 20 + 6 + 1);
  assert.equal(index([held], true).total, 14);
});
