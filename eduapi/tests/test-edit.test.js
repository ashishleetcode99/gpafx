import './helpers/offline.js';
import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

const { default: mongoose } = await import('mongoose');
const { default: mockTestRoutes } = await import('../src/routes/mockTest.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com` });
const users = [user('asha', 'student'), user('teach', 'teacher'), user('other', 'teacher'), user('boss', 'admin')];
const tokens = Object.fromEntries(users.map((u) => [u.id, signToken(u)]));
let server;
let base;

const paper = () => ({
  id: 't1', slug: 't1-slug', title: 'Paper', subject: 'General', duration: 10, totalMarks: 2, totalQuestions: 2,
  resultsReleased: false, holdResults: true, maxAttempts: 1, maxWarnings: 3, createdBy: 'teach', submissions: 0, avgScore: 'Pending',
  questions: [
    { question: 'Q1', options: ['A) red', 'B) blue'], correctAnswer: 1, negativeMarks: 0 },
    { question: 'Q2', options: ['A) one', 'B) two'], correctAnswer: 0, negativeMarks: 0 },
  ],
});
const same = (i) => ({ sourceIndex: i });
const fresh = { question: 'Q3', options: ['x', 'y'], correctAnswer: 0, marks: 2, negativeMarks: 0.5, sectionName: 'Extra' };

async function call(method, path, as, body) {
  const res = await fetch(`${base}/mock-tests${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const edit = (body, as = 'teach') => call('PUT', '/t1', as, { baseEditedAt: db.data.mockTests[0].editedAt || null, ...body });
const take = async (as, selectedAnswers) => {
  await call('POST', '/t1/start', as);
  return call('POST', '/t1/submit', as, { selectedAnswers });
};

mongoose.set('bufferTimeoutMS', 200);

before(() => {
  db.save = () => {};
  const app = express();
  app.use(express.json());
  app.use('/mock-tests', mockTestRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => {
  db.data = { users, courses: [], enrollments: [], mockTests: [paper()], testAttempts: [], examSessions: [], auditLogs: [] };
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('only the test\'s own teacher or an admin can edit it', async () => {
  assert.equal((await edit({ title: 'X' }, null)).status, 401);
  assert.equal((await edit({ title: 'X' }, 'asha')).status, 403);
  assert.equal((await edit({ title: 'X' }, 'other')).status, 403);
  assert.equal(db.data.mockTests[0].title, 'Paper');
  assert.equal((await edit({ title: 'X' })).data.title, 'X');
  assert.equal((await edit({ title: 'Y' }, 'boss')).data.title, 'Y');
});

test('settings change, and results cannot be released or ownership taken through an edit', async () => {
  const res = await edit({ duration: 45, startTime: '2026-12-26T10:00', endTime: '2026-12-26T12:00', resultsReleased: true, holdResults: false, createdBy: 'other', submissions: 99, questions: [same(0), same(1)] });
  assert.equal(res.status, 200);
  const saved = db.data.mockTests[0];
  assert.deepEqual([saved.duration, saved.startTime, saved.resultsReleased, saved.holdResults, saved.createdBy, saved.submissions], [45, '2026-12-26T10:00', false, true, 'teach', 0]);
  assert.deepEqual(saved.questions, paper().questions, 'untouched questions stay as they were');
  for (const wrong of [{ title: ' ' }, { duration: 0 }, { maxWarnings: 50 }, { endTime: '2026-12-26T09:00' }, { questions: [] }, { courseId: 'nope' }]) {
    assert.equal((await edit(wrong)).status, 400, JSON.stringify(wrong));
  }
});

test('before anyone takes it, questions can be added, removed and moved', async () => {
  const res = await edit({ questions: [same(1), fresh] });
  assert.equal(res.status, 200);
  const saved = db.data.mockTests[0];
  assert.deepEqual(saved.questions.map((q) => [q.question, q.marks]), [['Q2', 1], ['Q3', 2]]);
  assert.deepEqual([saved.totalQuestions, saved.totalMarks], [2, 3]);
  assert.deepEqual(saved.sections.map((s) => [s.name, s.questionsCount]), [['General', 1], ['Extra', 1]]);
  assert.equal(saved.questions[1].sourceIndex, undefined);
  for (const wrong of [{ ...fresh, question: '' }, { ...fresh, options: ['x', ''] }, { ...fresh, correctAnswer: 5 }, { ...fresh, marks: 0 }]) {
    assert.equal((await edit({ questions: [same(0), wrong] })).status, 400);
  }
  assert.equal((await edit({ questions: [same(0), same(0)] })).status, 400);
});

test('a corrected answer gives submitted students their new marks', async () => {
  await take('asha', { 0: 0, 1: 0 });
  assert.equal(db.data.testAttempts[0].score, 1);
  const res = await edit({ questions: [{ sourceIndex: 0, correctAnswer: 0 }, same(1)] });
  assert.deepEqual([res.status, res.data.regraded, res.data.avgScore], [200, 1, '2.0/2']);
  const attempt = db.data.testAttempts[0];
  assert.deepEqual([attempt.score, attempt.marks, attempt.correctCount, attempt.wrongCount, attempt.percentage], [2, 2, 2, 0, 100]);
  assert.deepEqual(attempt.selectedAnswers, { 0: 0, 1: 0 });
});

test('after a student has taken it, nothing their answers point at can move', async () => {
  await take('asha', { 0: 1 });
  assert.equal((await call('GET', '/t1', 'teach')).data.questionsLocked, true);
  for (const questions of [[same(0)], [same(1), same(0)], [same(0), same(1), fresh], [same(0), fresh]]) {
    assert.equal((await edit({ questions })).status, 409);
  }
  assert.equal((await edit({ questions: [{ sourceIndex: 0, options: ['blue', 'red'] }, same(1)] })).status, 409);
  assert.equal((await edit({ questions: [{ sourceIndex: 0, question: 'Q1 fixed', options: ['A) red', 'B) dark blue'] }, same(1)] })).status, 200);
  assert.equal(db.data.mockTests[0].questions[0].question, 'Q1 fixed');
  assert.equal(db.data.testAttempts[0].score, 1);
});

test('while a student is inside, their time stays and warning rules cannot change', async () => {
  await call('POST', '/t1/start', 'asha');
  const { deadlineAt } = db.data.examSessions[0];
  assert.equal((await edit({ maxWarnings: 1 })).status, 409);
  assert.equal((await edit({ proctored: false })).status, 409);
  assert.equal((await edit({ questions: [same(0)] })).status, 409);
  assert.equal((await edit({ duration: 1 })).status, 200);
  assert.equal(db.data.examSessions[0].deadlineAt, deadlineAt);
  await edit({ questions: [{ sourceIndex: 0, correctAnswer: 0 }, same(1)] });
  await call('POST', '/t1/submit', 'asha', { selectedAnswers: { 0: 0 } });
  assert.equal(db.data.testAttempts[0].score, 1, 'graded with the corrected answer');
});

test('a teacher\'s own trial does not lock the paper', async () => {
  await take('teach', { 0: 1 });
  await call('POST', '/t1/start', 'teach');
  assert.equal((await edit({ questions: [same(0)] })).status, 200);
  assert.equal(db.data.examSessions.length, 0);
});

test('an edit made on an old copy is refused', async () => {
  await edit({ title: 'First' });
  assert.equal((await edit({ title: 'Second', baseEditedAt: null })).status, 409);
  assert.equal(db.data.mockTests[0].title, 'First');
});
