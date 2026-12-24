import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import * as XLSX from 'xlsx';
import { formatTestTime, parseQuestionSheet, questionSheetRows } from '../../src/utils/questionSheet.js';

// Point at an unreachable database before anything loads .env, so these tests
// can never read or write the real MongoDB.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test?serverSelectionTimeoutMS=200';

// dbStore writes data.json while loading, so stub the write before importing it
const { default: fs } = await import('node:fs');
fs.writeFileSync = () => {};

const { default: mongoose } = await import('mongoose');
const { default: teacherRoutes } = await import('../src/routes/teacher.routes.js');
const { db } = await import('../src/data/dbStore.js');
const { QuestionBankItem } = await import('../src/models/index.js');
const { signToken } = await import('../src/middleware/auth.middleware.js');

const user = (id, role) => ({ id, role, name: id, email: `${id}@example.com` });
const tokens = {};
let server;
let url;

before(async () => {
  const users = [user('asha', 'student'), user('teach', 'teacher')];
  db.data.users = users;
  db.data.questionBank = [];
  db.save = () => {};
  for (const u of users) tokens[u.id] = signToken(u);
  const app = express();
  app.use(express.json());
  app.use('/teacher', teacherRoutes);
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  url = `http://127.0.0.1:${server.address().port}/teacher/question-bank`;
});

after(async () => {
  server.close();
  await mongoose.disconnect();
});

const save = (as, questions) => fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens[as]}` },
  body: JSON.stringify({ questions, bankId: 'b1', bankTitle: 'Bank' }),
});

/** Excel keeps a typed time or date as a number plus a display format. */
const shown = (v, z) => ({ t: 'n', v, z });

function sheet(rows) {
  const ws = XLSX.utils.json_to_sheet(rows.map(() => ({})));
  const headers = [...new Set(rows.flatMap(Object.keys))];
  headers.forEach((h, c) => { ws[XLSX.utils.encode_cell({ r: 0, c })] = { t: 's', v: h }; });
  rows.forEach((row, i) => headers.forEach((h, c) => {
    const value = row[h];
    if (value === undefined) return;
    ws[XLSX.utils.encode_cell({ r: i + 1, c })] = typeof value === 'object' ? value : { t: typeof value === 'number' ? 'n' : 's', v: value };
  }));
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' });
}
const read = (...rows) => parseQuestionSheet(sheet(rows), 'Default Section');
const optionsOf = (q) => [q.optionA, q.optionB, q.optionC, q.optionD];

test('times, dates, percents and fractions import the way Excel shows them', () => {
  const { questions: [a, b], timeCells } = read(
    { QUESTION: 'When?', OPTION_1: shown(8.5 / 24, 'h:mm'), OPTION_2: shown(20.5 / 24, 'h:mm AM/PM'), OPTION_3: shown(27.5 / 24, '[h]:mm:ss'), OPTION_4: '10:30' },
    { QUESTION: 'Which?', OPTION_1: shown(46016, 'm/d/yy'), OPTION_2: shown(0.25, '0%'), OPTION_3: shown(0.5, '# ?/?'), OPTION_4: 0 },
  );
  assert.deepEqual(optionsOf(a), ['8:30', '8:30 PM', '27:30:00', '10:30']);
  assert.deepEqual(optionsOf(b), ['25-12-2025', '25%', '1/2', '0']);
  assert.deepEqual(timeCells.map((c) => c.rowNumber), [2, 2, 2, 3]);

  const { questions: [c], timeCells: none } = read({ QUESTION: 'q', OPTION_1: shown(5, '0" days"'), OPTION_2: shown(5, '[Red]0.00'), OPTION_3: 1.5, OPTION_4: shown(46016.4375, 'm/d/yy h:mm') });
  assert.deepEqual(optionsOf(c), ['5 days', '5.00', '1.5', '25-12-2025 10:30']);
  assert.equal(none.length, 1);
});

test('every minute of the day keeps its time', () => {
  const minutes = Array.from({ length: 1440 }, (_, i) => i);
  const { questions } = read(...minutes.map((m) => ({ QUESTION: 'q', OPTION_1: shown(m / 1440, 'h:mm') })));
  assert.deepEqual(questions.map((q) => q.optionA), minutes.map((m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`));
});

test('a time in CORRECT_ANSWER finds its option, and a missing answer is reported', () => {
  const options = { OPTION_1: shown(7.5 / 24, 'h:mm'), OPTION_2: shown(8.5 / 24, 'h:mm'), OPTION_3: 'x', OPTION_4: 'y' };
  const { questions, rowsWithoutAnswer } = read(
    { QUESTION: 'q1', ...options, CORRECT_ANSWER: shown(8.5 / 24, 'h:mm') },
    { QUESTION: 'q2', ...options, CORRECT_ANSWER: 'not there' },
  );
  assert.equal(questions[0].correct, 1);
  assert.deepEqual(rowsWithoutAnswer, [3]);
});

test('the yes/no columns win over CORRECT_ANSWER', () => {
  const { questions: [q] } = read({
    QUESTION: 'q', CORRECT_ANSWER: '1', OPTION_1: '4', OPTION_2: '3', OPTION_3: '1', OPTION_4: '2',
    OPTION_1_IS_CORRECT: 'no', OPTION_2_IS_CORRECT: 'no', OPTION_3_IS_CORRECT: 'yes', OPTION_4_IS_CORRECT: 'no',
  });
  assert.equal(q.correct, 2);
});

test('Hindi columns import together with English', () => {
  const { questions: [q] } = read({
    QUESTION: 'Capital of India?', QUESTION_HINDI: 'भारत की राजधानी?', DESCRIPTION: 'Delhi', 'Description Hindi': 'दिल्ली',
    OPTION_1: 'Delhi', OPTION_1_HINDI: 'दिल्ली', OPTION_2: 'Pune', OPTION_2_HI: 'पुणे',
    'Option C': 'Agra', 'Option C Hindi': 'आगरा', OPTION_4: 'Surat', 'Hindi Option 4': 'सूरत', CORRECT_ANSWER: 'A',
  });
  assert.equal(q.text, 'Capital of India?');
  assert.equal(q.textHi, 'भारत की राजधानी?');
  assert.deepEqual([q.optionAHi, q.optionBHi, q.optionCHi, q.optionDHi], ['दिल्ली', 'पुणे', 'आगरा', 'सूरत']);
  assert.equal(q.explanationHi, 'दिल्ली');
});

test('an older English-only file still imports', () => {
  const { questions } = read({ 'Question Text': 'Old', 'Option A': 'a', 'Option B': 'b', 'Option C': 'c', 'Option D': 'd', 'Correct Answer': 'C', Marks: 2 });
  const [q] = questions;
  assert.deepEqual([q.text, q.correct, q.marks, q.negativeMarks, q.section, q.textHi], ['Old', 2, 2, 0.25, 'Default Section', '']);
});

test('the template imports cleanly, and an export imports back the same', () => {
  const template = parseQuestionSheet(fs.readFileSync(new URL('../../public/templates/new_questions_import.xlsx', import.meta.url)), 'x');
  assert.equal(template.questions.length, 4);
  assert.deepEqual([template.timeCells, template.rowsWithoutAnswer, template.settings, template.unreadable], [[], [], {}, []]);
  assert.equal(template.questions[0].optionBHi, 'सुबह 11:15');
  assert.deepEqual(read(...questionSheetRows(template.questions, 'x')).questions, template.questions);
});

const q = { QUESTION: 'q', OPTION_1: 'a', CORRECT_ANSWER: 'A' };
const settingsFor = (extra) => read({ ...q, ...extra }).settings;

test('the test start time, end time and duration import exactly as written', () => {
  const december25 = 46381 + 10.5 / 24;
  assert.deepEqual(settingsFor({ TEST_START_TIME: shown(december25, 'dd-mm-yyyy h:mm AM/PM'), TEST_END_TIME: '25-12-2026 01:05 PM', TEST_DURATION_MINUTES: 90 }),
    { startTime: '2026-12-25T10:30', endTime: '2026-12-25T13:05', duration: '90' });
  for (const text of ['5/1/2027 9:00 am', '05-01-2027 09:00', '5 Jan 2027, 9:00 AM', '5-January-27 9.00 a.m.', '2027-01-05T09:00']) {
    assert.equal(settingsFor({ 'Test Start Time': text }).startTime, '2027-01-05T09:00', text);
  }
  assert.equal(settingsFor({ TEST_START_TIME: '05-01-2027 12:00 AM' }).startTime, '2027-01-05T00:00');
  assert.equal(settingsFor({ TEST_END_TIME: '05-01-2027 12:00 PM' }).endTime, '2027-01-05T12:00');
  for (const duration of ['90 min', '1:30', shown(1.5 / 24, 'h:mm')]) assert.equal(settingsFor({ TEST_DURATION_MINUTES: duration }).duration, '90');
});

test('shorter column names work, and a time column with no use is reported', () => {
  const { settings, unusedTimeColumns } = read({ ...q, 'Start Time': shown(46381.4375, 'm/d/yy h:mm'), 'End Time': '25-12-2026 1:30 PM', 'Duration (Min)': shown(1 / 24, 'h:mm'), Time: shown(0.4375, 'h:mm') });
  assert.deepEqual(settings, { startTime: '2026-12-25T10:30', endTime: '2026-12-25T13:30', duration: '60' });
  assert.deepEqual(unusedTimeColumns, ['TIME']);
});

test('a test time that cannot be understood is reported, never guessed', () => {
  const bad = ['31-02-2027 10:00', '12-25-2026 10:00', '25-12-2026', '10:30 AM', 'kal subah', '25-12-2026 13:00 PM', shown(46381, 'dd-mm-yyyy'), shown(0.4375, 'h:mm')];
  for (const value of bad) {
    const { settings, unreadable } = read({ ...q, TEST_START_TIME: value });
    assert.deepEqual([settings, unreadable.length], [{}, 1]);
  }
  assert.equal(read({ ...q, TEST_DURATION_MINUTES: 'long' }).unreadable.length, 1);
});

test('test times export and import back, and a row holding only them is not a question', () => {
  const settings = { startTime: '2027-01-05T00:05', endTime: '2027-01-05T14:00', duration: '45' };
  const question = read(q).questions;
  const again = read(...questionSheetRows([...question, ...question], 'x', settings));
  assert.deepEqual([again.settings, again.questions.length], [settings, 2]);
  assert.equal(read({ TEST_DURATION_MINUTES: 45 }, q).questions.length, 1);
  assert.equal(formatTestTime(settings.startTime), '5 Jan 2027, 12:05 AM');
});

test('the Question Bank keeps the Hindi text, for staff only', async () => {
  const question = { text: 'Q', optionA: 'a', textHi: 'प्र', optionAHi: 'क', optionBHi: 'ख', optionCHi: 'ग', optionDHi: 'घ', explanationHi: 'व्या' };
  assert.equal((await save('asha', [question])).status, 403);
  assert.equal(db.data.questionBank.length, 0);

  assert.equal((await save('teach', [question])).status, 201);
  const [saved] = db.data.questionBank;
  const inMongo = new QuestionBankItem(saved);
  for (const field of ['textHi', 'optionAHi', 'optionBHi', 'optionCHi', 'optionDHi', 'explanationHi']) {
    assert.equal(saved[field], question[field]);
    assert.equal(inMongo[field], question[field]);
  }
});
