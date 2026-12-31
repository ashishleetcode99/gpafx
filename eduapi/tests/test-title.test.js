import './helpers/offline.js';
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { cleanSavedTitles, cleanTitle } from '../src/data/testTitle.js';

const { default: mongoose } = await import('mongoose');
const { default: mockTestRoutes } = await import('../src/routes/mockTest.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');
const { MockTest } = await import('../src/models/index.js');

const teacher = { id: 'teach', role: 'teacher', name: 'teach', email: 'teach@example.com' };
const student = { id: 'asha', role: 'student', name: 'asha', email: 'asha@example.com' };
let server;

before(() => {
  db.save = () => {};
  MockTest.create = async () => {};
  MockTest.findOneAndUpdate = async () => {};
  db.data = { users: [teacher, student], courses: [], mockTests: [], testAttempts: [], examSessions: [], auditLogs: [] };
  const app = express();
  app.use(express.json());
  app.use('/mock-tests', mockTestRoutes);
  server = app.listen(0);
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('underscores become natural separators and other titles stay as they are', () => {
  assert.equal(cleanTitle('UPSC Maths _ Percentage - Easy'), 'UPSC Maths - Percentage - Easy');
  assert.equal(cleanTitle('UPSC Maths_ Percentage'), 'UPSC Maths - Percentage');
  assert.equal(cleanTitle('_Mock_Test_1_'), 'Mock Test 1');
  assert.equal(cleanTitle('SBI PO: Mock 01 \u2014 2026'), 'SBI PO: Mock 01 \u2014 2026');
});

test('saved tests are cleaned everywhere their title is repeated', () => {
  const data = {
    mockTests: [{ id: 't', slug: 'maths-easy', title: 'Maths _ Easy' }, { id: 'u', title: 'Plain' }],
    testAttempts: [{ testTitle: 'Maths _ Easy' }, {}],
    notifications: [{ title: 'New: Maths _ Easy', message: 'my_file stays' }],
  };
  cleanSavedTitles(data);
  assert.deepEqual(data.mockTests.map((t) => t.title), ['Maths - Easy', 'Plain']);
  assert.equal(data.mockTests[0].slug, 'maths-easy');
  assert.equal(data.testAttempts[0].testTitle, 'Maths - Easy');
  assert.deepEqual(data.notifications[0], { title: 'New: Maths - Easy', message: 'my_file stays' });
});

test('a damaged entry saved earlier does not stop the cleaning of the others', () => {
  const data = {
    mockTests: [null, { id: 't', title: 'Maths _ Easy' }],
    testAttempts: [null, { testTitle: 'Maths _ Easy' }],
    notifications: [null, { title: 5, message: { a: 1 } }, { title: 'New: Maths _ Easy', message: 7 }],
  };
  cleanSavedTitles(data);
  assert.equal(data.mockTests[1].title, 'Maths - Easy');
  assert.equal(data.testAttempts[1].testTitle, 'Maths - Easy');
  assert.deepEqual(data.notifications, [null, { title: 5, message: { a: 1 } }, { title: 'New: Maths - Easy', message: 7 }]);
});

test('a new title and an edited title are cleaned, and only staff can save one', async () => {
  const send = async (method, path, who, body) => {
    const res = await fetch(`http://127.0.0.1:${server.address().port}/mock-tests${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${signToken(who)}` },
      body: JSON.stringify(body),
    });
    return { status: res.status, ...(await res.json()) };
  };
  const questions = [{ question: 'Q', options: ['a', 'b'], correctAnswer: 0, marks: 1, negativeMarks: 0 }];
  assert.equal((await send('POST', '', student, { title: 'A _ B', questions })).status, 403);
  assert.equal((await send('POST', '', teacher, { title: ' _ ', questions })).status, 400);
  const made = await send('POST', '', teacher, { title: 'A _ B', questions });
  assert.equal(made.data.title, 'A - B');
  const edited = await send('PUT', `/${made.data.id}`, teacher, { baseEditedAt: null, title: 'A _ C' });
  assert.equal(edited.data.title, 'A - C');
});
