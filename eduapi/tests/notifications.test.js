import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

// Point at an unreachable database before anything loads .env, so these tests
// can never read or write the real MongoDB.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';

// dbStore writes data.json while loading, so stub the write before importing it
const { default: fs } = await import('node:fs');
fs.writeFileSync = () => {};

const { default: mongoose } = await import('mongoose');
const { default: notificationRoutes } = await import('../src/routes/notification.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com` });
const tokens = {};
let server;
let base;

async function call(method, path, as, body) {
  const res = await fetch(`${base}/notifications${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const titles = async (as, query = '') => (await call('GET', query, as)).data.map((n) => n.title).sort();
const send = (as, title, targetAudience) => call('POST', '', as, { title, message: 'm', targetAudience });

before(async () => {
  const users = [user('asha', 'student'), user('bala', 'student'), user('ravi', 'teacher'), user('boss', 'admin')];
  db.save = () => {};
  db.data = { users, courses: [], enrollments: [], notifications: [], auditLogs: [] };
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json());
  app.use('/notifications', notificationRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('each audience gets only its own notifications in the bell', async () => {
  assert.equal((await send('asha', 'fake', 'all')).status, 403);
  assert.equal((await send(undefined, 'fake', 'all')).status, 401);
  for (const audience of ['all', 'students', 'teachers', 'admin']) {
    assert.equal((await send('boss', audience, audience)).status, 201);
  }
  db.createNotification({ title: 'only asha', message: 'm', userId: 'asha' });

  assert.deepEqual(await titles('asha', '?mine=1'), ['all', 'only asha', 'students']);
  assert.deepEqual(await titles('bala', '?mine=1'), ['all', 'students']);
  assert.deepEqual(await titles('ravi', '?mine=1'), ['all', 'teachers']);
  assert.deepEqual(await titles('boss', '?mine=1'), ['admin', 'all']);
  // The admin's Broadcasts log still lists everything except private messages
  assert.deepEqual(await titles('boss'), ['admin', 'all', 'students', 'teachers']);
});

test('reading a notification counts only for the person who read it', async () => {
  const unread = async (as) => (await call('GET', '?mine=1', as)).unreadCount;
  const { data } = await call('GET', '?mine=1', 'bala');
  assert.equal(await unread('bala'), 2);

  assert.equal((await call('PATCH', `/${data[0].id}/read`)).status, 401);
  await call('PATCH', `/${data[0].id}/read`, 'bala');
  await call('PATCH', `/${data[0].id}/read`, 'bala');
  assert.equal(await unread('bala'), 1);
  assert.equal(await unread('asha'), 3);

  await call('PATCH', '/read-all', 'bala');
  assert.equal(await unread('bala'), 0);
  assert.equal(await unread('asha'), 3);
});
