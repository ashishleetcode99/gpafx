import './helpers/offline.js';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';

const { default: routes } = await import('../src/routes/testimonial.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { TestimonialList } = await import('../src/models/index.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const review = { name: 'Test Student', role: 'Test exam', quote: 'Good classes.' };
const tokens = {};
let server;
let base;

async function call(method, path = '', as, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const list = async () => (await call('GET')).data;

before(async () => {
  await db.ready;
  const users = ['student', 'teacher', 'admin'].map((role) => ({ id: role, role, name: role, email: `${role}@example.com` }));
  db.data = { users, auditLogs: [] };
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json());
  app.use('/t', routes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/t`;
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('only an admin can change testimonials', async () => {
  const { data: first } = await call('POST', '', 'admin', review);
  for (const [as, status] of [[undefined, 401], ['student', 403], ['teacher', 403]]) {
    assert.equal((await call('POST', '', as, review)).status, status);
    assert.equal((await call('PUT', `/${first.id}`, as, review)).status, status);
    assert.equal((await call('DELETE', `/${first.id}`, as)).status, status);
  }
  assert.equal((await list()).length, 1);
});

test('visitors see what the admin adds, edits and deletes, down to an empty list', async () => {
  const added = await call('POST', '', 'admin', { ...review, id: 'mine', extra: 'x' });
  assert.equal(added.status, 201);
  assert.notEqual(added.data.id, 'mine');
  assert.deepEqual((await list())[0], { id: added.data.id, ...review });

  await call('PUT', `/${added.data.id}`, 'admin', { ...review, name: 'New Name' });
  assert.equal((await list())[0].name, 'New Name');

  const ids = (await list()).map((t) => t.id);
  await Promise.all(ids.map((id) => call('DELETE', `/${id}`, 'admin')));
  assert.deepEqual(await list(), []);
  assert.equal((await call('DELETE', `/${ids[0]}`, 'admin')).status, 404);
  assert.equal((await call('PUT', `/${ids[0]}`, 'admin', review)).status, 404);
});

test('missing and too long fields are refused', async () => {
  for (const bad of [{ name: ' ' }, { quote: '' }, { role: { a: 1 } }, { quote: 'x'.repeat(601) }]) {
    assert.equal((await call('POST', '', 'admin', { ...review, ...bad })).status, 400);
  }
});

test('with MongoDB the saved list is used, and a failed save is reported', async (t) => {
  let doc = null;
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
  t.after(() => { delete mongoose.connection.readyState; });
  t.mock.method(TestimonialList, 'findOne', () => ({ lean: async () => doc }));
  const write = t.mock.method(TestimonialList, 'updateOne', async (_filter, update) => { doc = update.$set; });

  assert.deepEqual(await list(), [], 'a new database has no reviews');
  await call('POST', '', 'admin', review);
  assert.equal((await list()).length, 1);
  for (const { id } of await list()) await call('DELETE', `/${id}`, 'admin');
  assert.deepEqual(doc.items, []);
  assert.deepEqual(await list(), [], 'deleted reviews do not come back');

  write.mock.mockImplementation(async () => { throw new Error('down'); });
  assert.equal((await call('POST', '', 'admin', review)).status, 503);
  assert.deepEqual(await list(), []);
});

test('in production nothing is saved or shown without the database', async (t) => {
  const previous = process.env.NODE_ENV;
  t.after(() => { if (previous === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = previous; });
  process.env.NODE_ENV = 'production';
  assert.equal((await call('GET')).status, 503);
  assert.equal((await call('POST', '', 'admin', review)).status, 503);
});
