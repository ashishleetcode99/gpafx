import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { withUnsentAnswers } from '../../src/utils/examSession.js';

// Point at an unreachable database before anything loads .env, so these tests
// can never read or write the real MongoDB.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';

// dbStore writes data.json while loading, so stub the write before importing it
const { default: fs } = await import('node:fs');
fs.writeFileSync = () => {};

const { default: mongoose } = await import('mongoose');
const { default: mockTestRoutes } = await import('../src/routes/mockTest.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { deadlineFor, parseExamTime } = await import('../src/data/examRules.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');
const { closeExpiredAttempts, scoreAnswers } = await import('../src/data/examGrading.js');
const { ExamSession, TestAttempt } = await import('../src/models/index.js');

const MINUTE = 60 * 1000;
const fromNow = (minutes) => new Date(Date.now() + minutes * MINUTE).toISOString();
const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com` });
const users = [user('asha', 'student'), user('ravi', 'student'), user('meera', 'student'), user('teach', 'teacher')];
const tokens = {};
let server;
let base;

const paper = (extra) => ({
  id: 't1', slug: 't1-slug', title: 'Paper', subject: 'General', duration: 10, totalMarks: 2, resultsReleased: true, maxAttempts: 1,
  questions: [
    { question: 'Q1', options: ['a', 'b'], correctAnswer: 1 },
    { question: 'Q2', options: ['a', 'b'], correctAnswer: 0 },
  ],
  ...extra,
});
async function call(method, path, as, body) {
  const res = await fetch(`${base}/mock-tests${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, ...(await res.json()) };
}
const start = (as) => call('POST', '/t1/start', as);
const submit = (as, selectedAnswers) => call('POST', '/t1/submit', as, { selectedAnswers });
const sync = (as, body) => call('POST', '/t1/session/sync', as, body);
const usePaper = (extra) => { db.data.mockTests = [paper(extra)]; };
const endTimeAgo = (minutes) => { db.data.examSessions[0].deadlineAt = fromNow(-minutes); };

before(async () => {
  db.save = () => {};
  users.forEach((u) => { tokens[u.id] = signToken(u); });
  const app = express();
  app.use(express.json());
  app.use('/mock-tests', mockTestRoutes);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => {
  db.data = { users, mockTests: [paper()], testAttempts: [], examSessions: [], auditLogs: [] };
});
after(async () => { server.close(); await mongoose.disconnect(); });

test('a test opens at its start time and closes at its end time', async () => {
  usePaper({ startTime: fromNow(5) });
  const early = await start('asha');
  assert.equal(early.status, 403);
  assert.match(early.message, /opens on/);

  usePaper({ endTime: fromNow(-1) });
  assert.match((await start('asha')).message, /closed on/);

  usePaper({ startTime: fromNow(-5), endTime: fromNow(5) });
  const open = await start('asha');
  assert.equal(open.status, 200);
  // The test closes in 5 minutes, sooner than its 10 minute duration
  assert.ok(open.data.session.remainingSeconds <= 300 && open.data.session.remainingSeconds > 290);
});

test('times without a zone are read as India time', () => {
  assert.equal(parseExamTime('2026-10-14T09:30'), Date.parse('2026-10-14T04:00:00Z'));
  assert.equal(parseExamTime('2026-10-14T09:30:00Z'), Date.parse('2026-10-14T09:30:00Z'));
  assert.equal(parseExamTime(''), null);
  assert.equal(deadlineFor({ duration: 10 }, 0), 10 * MINUTE);
});

test('the paper is only shown after the attempt has started', async () => {
  for (const as of [undefined, 'asha']) {
    assert.deepEqual((await call('GET', '/', as)).data[0].questions, []);
    const info = (await call('GET', '/t1?mode=take', as)).data;
    assert.deepEqual([info.questions, info.totalQuestions], [[], 2]);
  }
  const started = await start('asha');
  assert.equal(started.data.test.questions.length, 2);
  assert.equal(started.data.test.questions[0].correctAnswer, undefined);
  assert.equal((await start(undefined)).status, 401);
});

test('the attempt limit is enforced and earlier attempts are kept', async () => {
  usePaper({ maxAttempts: 2 });
  for (const answers of [{ 0: 1 }, { 0: 1, 1: 0 }]) {
    assert.equal((await start('asha')).status, 200);
    assert.equal((await submit('asha', answers)).status, 200);
  }
  const third = await start('asha');
  assert.equal(third.status, 403);
  assert.match(third.message, /all 2 attempts/);
  assert.equal(db.data.testAttempts.length, 2);
  assert.equal((await call('GET', '/t1/result', 'asha')).data.score, 2);
  assert.equal((await call('GET', '/t1', 'asha')).data.attemptsUsed, 2);

  // Another student and the staff are not affected
  assert.equal((await start('ravi')).status, 200);
  assert.equal((await start('teach')).status, 200);
});

test('a test cannot be submitted without starting, and a repeated submit changes nothing', async () => {
  assert.equal((await submit('asha', { 0: 1 })).status, 409);
  await start('asha');
  const first = await submit('asha', { 0: 1 });
  const again = await submit('asha', { 0: 1, 1: 0 });
  assert.equal(again.status, 200);
  assert.equal(again.data.id, first.data.id);
  assert.equal(again.data.score, first.data.score);
  assert.equal(db.data.testAttempts.length, 1);
});

test('answers sent after the deadline are ignored', async () => {
  await start('asha');
  assert.equal((await sync('asha', { selectedAnswers: { 0: 1 } })).status, 200);
  endTimeAgo(2);
  assert.equal((await sync('asha', { selectedAnswers: { 0: 1, 1: 0 } })).status, 409);
  const late = await submit('asha', { 0: 1, 1: 0 });
  assert.equal(late.status, 200);
  assert.equal(late.data.lateSubmission, true);
  assert.deepEqual(late.data.selectedAnswers, { 0: 1 });
  assert.equal(late.data.score, 1);
});

test('a submit a few seconds after the deadline still counts', async () => {
  await start('asha');
  endTimeAgo(0.1);
  const res = await submit('asha', { 0: 1, 1: 0 });
  assert.equal(res.data.lateSubmission, false);
  assert.equal(res.data.score, 2);
});

test('the browser cannot reset or extend its clock', async () => {
  const first = await start('asha');
  await sync('asha', { selectedAnswers: {}, remainingSeconds: 99999, startedAt: fromNow(60), deadlineAt: fromNow(600), violationsCount: 2 });
  await sync('asha', { selectedAnswers: {}, violationsCount: 0 });
  const again = await start('asha');
  assert.equal(again.data.session.deadlineAt, first.data.session.deadlineAt);
  assert.equal(again.data.session.startedAt, first.data.session.startedAt);
  assert.equal(again.data.session.violationsCount, 2);
});

test('warnings are logged with the server time and cannot be removed', async () => {
  await start('asha');
  await sync('asha', { violationsCount: 1, violationLog: [{ type: 'screenshot', at: '2001-01-01T00:00:00Z' }] });
  await sync('asha', { violationsCount: 0, violationLog: [] });
  await sync('asha', { violationLog: [{ type: 'changed' }, { type: '<b>x</b>' }] });
  const { session } = (await start('asha')).data;
  assert.deepEqual(session.violationLog.map((v) => v.type), ['screenshot', 'other']);
  assert.ok(Date.now() - Date.parse(session.violationLog[0].at) < 60000);
  assert.equal(session.violationsCount, 2);
  await submit('asha', { 0: 1 });
  const seen = await call('GET', '/t1/participants', 'teach');
  assert.equal(seen.status, 200);
  assert.equal(db.data.testAttempts[0].violationLog.length, 2);
  assert.equal(db.data.testAttempts[0].terminated, false);
});

test('after the last warning answers are locked and the attempt is marked as ended', async () => {
  const third = { selectedAnswers: { 0: 1 }, violationsCount: 3 };
  await start('asha');
  assert.equal((await sync('asha', third)).status, 200);
  assert.equal((await sync('asha', { selectedAnswers: { 0: 1, 1: 0 } })).status, 409);
  const res = await submit('asha', { 0: 1, 1: 0 });
  assert.equal(res.data.score, 1);
  assert.equal(res.data.terminated, true);

  // Nothing is locked when the teacher switched proctoring off
  usePaper({ proctored: false });
  await start('ravi');
  await sync('ravi', third);
  const free = await submit('ravi', { 0: 1, 1: 0 });
  assert.equal(free.data.score, 2);
  assert.equal(free.data.terminated, false);
});

test('a student removed for warnings cannot start again until an admin deletes that attempt', async () => {
  usePaper({ maxAttempts: 999 });
  await start('meera');
  await submit('meera', { 0: 1 });
  assert.equal((await start('meera')).status, 200, 'an ordinary submit leaves the other attempts');

  await sync('meera', { violationsCount: 3 });
  assert.equal((await submit('meera', {})).data.terminated, true);
  const again = await start('meera');
  assert.equal(again.status, 403);
  assert.match(again.message, /warning limit/);
  assert.equal(db.data.examSessions.length, 0, 'no new clock was started');
  assert.equal((await call('GET', '/t1?mode=take', 'meera')).data.removedForWarnings, true);
  assert.equal((await start('ravi')).status, 200, 'other students are not affected');

  db.deleteAttemptById(db.data.testAttempts.find((a) => a.terminated).id);
  assert.equal((await start('meera')).status, 200);
});

test('students are told the same marks that the grading uses', async () => {
  usePaper({ totalMarks: 40 });
  const { questions } = (await start('asha')).data.test;
  assert.deepEqual([questions[0].marks, questions[0].negativeMarks], [20, 5]);
  assert.equal((await submit('asha', { 0: 1, 1: 1 })).data.score, 15);
  const review = (await call('GET', '/t1', 'asha')).data.questions[0];
  assert.deepEqual([review.marks, review.negativeMarks, review.correctAnswer], [20, 5, 1]);

  // A question's own marks win, and no negative marking stays at zero
  usePaper({ questions: [{ question: 'Q', options: ['a', 'b'], correctAnswer: 1, marks: 2, negativeMarks: 0 }] });
  const own = (await start('ravi')).data.test.questions[0];
  assert.deepEqual([own.marks, own.negativeMarks], [2, 0]);
});

test('the list, the instructions and the exam show one marking, the one the grading uses', async () => {
  const markings = async () => [
    (await call('GET', '')).data[0].marking,
    (await call('GET', '/t1?mode=take', 'asha')).data.marking,
    (await start('asha')).data.test.marking,
  ];
  const own = { options: ['a', 'b'], correctAnswer: 1, marks: 2.5, negativeMarks: 0.83 };
  usePaper({ totalMarks: 5, questions: [{ question: 'Q1', ...own }, { question: 'Q2', ...own }] });
  for (const marking of await markings()) assert.deepEqual(marking, [{ marks: 2.5, negativeMarks: 0.83 }]);
  // Scored directly: this file already uses up the submissions one student may send
  assert.equal(scoreAnswers(db.data.mockTests[0], { 0: 1, 1: 0 }).score, 1.67);

  usePaper({ questions: [{ question: 'Q1', ...own }, { question: 'Q2', ...own, marks: 1, negativeMarks: 0 }] });
  const listed = (await call('GET', '')).data[0];
  assert.deepEqual(listed.marking, [{ marks: 2.5, negativeMarks: 0.83 }, { marks: 1, negativeMarks: 0 }]);
  assert.deepEqual(listed.questions, [], 'the paper itself stays on the server');
});

test('an attempt left open is submitted with its saved answers once time is over', async () => {
  await start('meera');
  await sync('meera', { selectedAnswers: { 0: 1 }, questionStatus: { 0: 'answered' } });
  await closeExpiredAttempts();
  assert.equal(db.data.testAttempts.length, 0, 'time is still left');

  endTimeAgo(2);
  const { deadlineAt } = db.data.examSessions[0];
  await closeExpiredAttempts();
  await closeExpiredAttempts();
  assert.equal(db.data.testAttempts.length, 1);
  assert.equal(db.data.examSessions.length, 0);
  const [seen] = (await call('GET', '/t1/participants', 'teach')).data;
  assert.deepEqual([seen.email, seen.score, seen.submittedAt], ['meera@example.com', 1, deadlineAt]);

  // The student's own page, still open somewhere, gets that result and not a second attempt
  const late = await submit('meera', { 0: 1, 1: 0 });
  assert.deepEqual([late.status, late.data.score, late.data.lateSubmission], [200, 1, true]);
  assert.equal((await start('meera')).status, 403);
});

test("a teacher's own trial of a test is not submitted for them", async () => {
  await start('teach');
  endTimeAgo(2);
  await closeExpiredAttempts();
  assert.equal(db.data.testAttempts.length, 0);
});

test('an attempt is graded by only one of two servers, with the newest answers', async (t) => {
  let stored = null;
  let submittedElsewhere = true;
  Object.defineProperty(mongoose.connection, 'readyState', { value: 1, configurable: true });
  db.mongoConnected = true;
  t.after(() => { delete mongoose.connection.readyState; db.mongoConnected = false; });
  for (const name of ['findOneAndUpdate', 'deleteOne']) t.mock.method(ExamSession, name, async () => null);
  t.mock.method(ExamSession, 'findOneAndDelete', () => ({ lean: async () => stored }));
  t.mock.method(TestAttempt, 'exists', async () => submittedElsewhere);
  t.mock.method(TestAttempt, 'findOneAndUpdate', async () => null);

  await start('asha');
  endTimeAgo(2);
  await closeExpiredAttempts();
  assert.deepEqual([db.data.testAttempts.length, db.data.examSessions.length], [0, 0]);

  submittedElsewhere = false;
  await start('ravi');
  await sync('ravi', { selectedAnswers: {} });
  endTimeAgo(2);
  stored = { ...db.data.examSessions[0], selectedAnswers: { 0: 1, 1: 0 }, lastSyncedAt: fromNow(1) };
  await closeExpiredAttempts();
  assert.equal(db.data.testAttempts[0].score, 2);
});

test('answers the browser could not send are kept after a refresh', () => {
  const session = { startedAt: 'A', lastSyncedAt: 'S1', remainingSeconds: 50, selectedAnswers: { 0: 1, 1: 1 }, questionStatus: {}, violationsCount: 1 };
  const local = { unsent: true, ownerId: 'asha', startedAt: 'A', lastSyncedAt: 'S1', remainingSeconds: 999, selectedAnswers: { 0: 1, 2: 3 }, questionStatus: {}, violationsCount: 0 };
  const merged = withUnsentAnswers(session, local, 'asha');
  assert.deepEqual(merged.selectedAnswers, { 0: 1, 2: 3 }, 'an answer cleared offline stays cleared');
  assert.deepEqual([merged.remainingSeconds, merged.violationsCount], [50, 1]);

  // Another device saved in between, so its answers are kept too
  assert.deepEqual(withUnsentAnswers({ ...session, lastSyncedAt: 'S2' }, local, 'asha').selectedAnswers, { 0: 1, 1: 1, 2: 3 });

  for (const other of [null, { ...local, unsent: false }, { ...local, ownerId: 'ravi' }, { ...local, startedAt: 'B' }]) {
    assert.equal(withUnsentAnswers(session, other, 'asha'), session);
  }
});

test('the teacher chooses how many warnings end the exam', async () => {
  const publish = (as, maxWarnings) => call('POST', '/', as, { title: 'New paper', questions: paper().questions, maxWarnings });
  for (const wrong of [0, -1, 2.5, 21, 'many']) assert.equal((await publish('teach', wrong)).status, 400, String(wrong));
  assert.equal((await publish('asha', 5)).status, 403);
  assert.equal((await publish('teach', undefined)).data.maxWarnings, 3);
  assert.equal((await publish('teach', 5)).data.maxWarnings, 5);

  usePaper({ maxWarnings: 5 });
  assert.equal((await start('meera')).data.test.maxWarnings, 5);
  assert.equal((await sync('meera', { selectedAnswers: { 0: 1 }, violationsCount: 4 })).status, 200);
  assert.equal((await sync('meera', { selectedAnswers: { 0: 1 }, violationsCount: 5 })).status, 200);
  assert.equal((await sync('meera', { selectedAnswers: { 0: 1, 1: 0 } })).status, 409);
  const ended = await submit('meera', { 0: 1, 1: 0 });
  assert.deepEqual([ended.data.terminated, ended.data.score], [true, 1]);

  await start('ravi');
  await sync('ravi', { violationsCount: 4 });
  assert.equal((await submit('ravi', { 0: 1, 1: 0 })).data.terminated, false);
});

test('a paper with an empty question is refused when it is published or edited', async () => {
  const [good] = paper().questions;
  const publish = (questions) => call('POST', '/', 'teach', { title: 'New paper', totalMarks: 2, questions });
  for (const wrong of [[good, null], [good, 'Q2'], [good, []], 'Q1', { length: 1 }]) {
    assert.equal((await publish(wrong)).status, 400, JSON.stringify(wrong));
  }
  assert.equal(db.data.mockTests.length, 1);
  assert.equal((await publish([good])).data.questions.length, 1);

  usePaper({ createdBy: 'teach' });
  const edited = await call('PUT', '/t1', 'teach', { questions: [{ sourceIndex: 0 }, null] });
  assert.equal(edited.status, 400);
  assert.match(edited.message, /empty/);
  assert.equal(db.data.mockTests[0].questions.length, 2);
});

test('an empty question saved earlier breaks neither the list, the exam nor the scoring', async () => {
  const [q1, q2] = paper().questions;
  const own = { marks: 2, negativeMarks: 1 };
  usePaper({ createdBy: 'teach', totalMarks: 4, questions: [{ ...q1, ...own }, null, { ...q2, ...own }] });
  db.data.mockTests.push(paper({ id: 't2', slug: 't2-slug', createdBy: 'teach' }));

  for (const as of [undefined, 'meera', 'teach']) {
    const list = await call('GET', '/', as);
    assert.deepEqual([list.status, list.count], [200, 2]);
    assert.deepEqual(list.data[0].marking, [own]);
  }
  assert.equal((await call('GET', '/t1', 'teach')).status, 200);

  // Answers point at places, so the question after the empty one must stay third
  const { questions } = (await start('meera')).data.test;
  assert.deepEqual([questions.length, questions[0].question, questions[2].question], [3, 'Q1', 'Q2']);
  const result = scoreAnswers(db.data.mockTests[0], { 0: 1, 2: 0 });
  assert.deepEqual([result.score, result.correctCount, result.unattempted], [4, 2, 1]);
});
