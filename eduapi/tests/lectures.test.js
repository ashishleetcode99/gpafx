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
const { default: courseRoutes } = await import('../src/routes/course.routes.js');
const { default: enrollmentRoutes } = await import('../src/routes/enrollment.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { youtubeVideoId } = await import('../src/data/lectures.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const ID = 'abcdefghijk';
const LINK = `https://www.youtube.com/watch?v=${ID}`;
const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com` });
const tokens = {};
let server;
let base;

async function call(method, path, { as, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const save = (as, lectures) => call('PUT', '/courses/c1/lectures', { as, body: { lectures } });
const free = { title: 'Free one', youtubeUrl: `youtu.be/${ID}?si=x`, duration: '45:30', isFree: true };
const paid = { title: 'Paid one', youtubeUrl: LINK };

before(async () => {
  db.save = () => {};
  const users = [user('paid', 'student'), user('waiting', 'student'), user('teach', 'teacher'), user('other', 'teacher'), user('boss', 'admin')];
  const enrollment = (userId, status) => ({ id: `e_${userId}`, userId, courseId: 'c1', status });
  db.data = {
    users,
    courses: [{ id: 'c1', slug: 'c1-slug', title: 'Course', price: 100, instructorId: 'teach' }],
    enrollments: [enrollment('paid', 'APPROVED'), enrollment('waiting', 'PENDING')],
    auditLogs: [],
  };
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json());
  app.use('/courses', courseRoutes);
  app.use('/enrollments', enrollmentRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('students and other teachers cannot change lectures', async () => {
  assert.equal((await save(undefined, [free])).status, 401);
  assert.equal((await save('paid', [free])).status, 403);
  assert.equal((await save('other', [free])).status, 403);
  await call('PUT', '/courses/c1', { as: 'other', body: { videos: [free] } });
  assert.equal(db.data.courses[0].videos, undefined);
});

test('an admin can add, edit, reorder and delete lectures', async () => {
  const added = await save('boss', [free, paid]);
  assert.equal(added.status, 200);
  const [first, second] = added.data;
  assert.equal(first.youtubeUrl, LINK);
  assert.notEqual(first.id, second.id);

  const edited = await save('boss', [{ ...second, title: 'Renamed' }, first]);
  assert.deepEqual(edited.data.map((l) => [l.id, l.title]), [[second.id, 'Renamed'], [first.id, 'Free one']]);
  assert.deepEqual((await save('boss', [first])).data, [first]);
  assert.equal(db.data.auditLogs.length, 3);
});

test('bad lectures are refused and nothing is saved', async () => {
  const saved = structuredClone(db.data.courses[0].videos);
  const bad = [
    { ...paid, title: ' ' },
    { ...paid, duration: 'long' },
    { ...paid, youtubeUrl: 'https://www.youtube.com/@channel' },
    { ...paid, youtubeUrl: `https://example.com/watch?v=${ID}` },
    { ...paid, youtubeUrl: 'javascript:alert(1)' },
    null,
  ];
  for (const lecture of bad) assert.equal((await save('boss', [free, lecture])).status, 400);
  assert.equal((await save('boss', undefined)).status, 400);
  assert.deepEqual(db.data.courses[0].videos, saved);
});

test('common YouTube link shapes are understood', () => {
  for (const link of [LINK, `https://m.youtube.com/watch?list=x&v=${ID}`, `https://youtube.com/shorts/${ID}`, `https://www.youtube.com/live/${ID}?feature=share`, `https://www.youtube.com/embed/${ID}`]) {
    assert.equal(youtubeVideoId(link), ID, link);
  }
});

test('paid video links reach only approved students, the course teacher and admins', async () => {
  await save('boss', [free, paid]);
  const links = (course) => course.videos.map((v) => Boolean(v.youtubeUrl));
  for (const [as, expected] of [[undefined, false], ['waiting', false], ['paid', true], ['teach', true], ['other', false], ['boss', true]]) {
    for (const path of ['/courses/c1', '/courses/c1-slug']) {
      assert.deepEqual(links((await call('GET', path, { as })).data), [true, expected], `${as} ${path}`);
    }
    assert.deepEqual(links((await call('GET', '/courses', { as })).data[0]), [true, expected], `${as} list`);
  }
  assert.deepEqual(links((await call('GET', '/enrollments', { as: 'waiting' })).data[0].course), [true, false]);
  assert.deepEqual(links((await call('GET', '/enrollments/status?courseId=c1', { as: 'waiting' })).enrollment.course), [true, false]);
  assert.ok(db.data.courses[0].videos[1].youtubeUrl, 'the stored lecture keeps its link');
});
