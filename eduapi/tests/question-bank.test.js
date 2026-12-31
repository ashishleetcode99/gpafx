import './helpers/offline.js';
import test from 'node:test';
import assert from 'node:assert/strict';

const { default: mongoose } = await import('mongoose');
const { db } = await import('../src/data/dbStore.js');

const question = (extra) => ({ text: 'Find the odd one out', optionA: '2', optionB: '4', optionC: '6', optionD: '9', section: 'Reasoning Ability', ...extra });
const add = (extra, createdBy = 'teach') => db.addQuestionBankItems([question(extra)], { bankId: `manual_${createdBy}`, createdBy })[0];

test.beforeEach(() => { db.save = () => {}; db.data = { questionBank: [] }; });
test.after(() => mongoose.disconnect());

test('questions with the same text but other options are all kept', () => {
  add();
  add({ optionD: '11' });
  add();
  assert.equal(db.data.questionBank.length, 2);
});

test('a correction updates its own item', () => {
  const { id } = add();
  const fixed = add({ id, text: 'Find the odd number out', optionD: '7' });
  assert.equal(fixed.id, id);
  assert.deepEqual(db.data.questionBank.map((q) => [q.id, q.text, q.optionD]), [[id, 'Find the odd number out', '7']]);
});

test("another teacher's item is not overwritten by its id", () => {
  const { id } = add();
  const other = add({ id, text: 'Changed' }, 'other');
  assert.notEqual(other.id, id);
  assert.equal(db.data.questionBank.find((q) => q.id === id).text, 'Find the odd one out');
});
