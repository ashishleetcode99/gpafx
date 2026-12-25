import test from 'node:test';
import assert from 'node:assert/strict';
import { formatRuns, plainText, toggleFormat } from '../../src/utils/questionFormat.js';

const run = (text, bold = false, italic = false) => ({ text, bold, italic });
const toggle = (text, part, style) => {
  const start = text.indexOf(part);
  return toggleFormat(text, start, start + part.length, style)?.text;
};

test('ordinary question text is left exactly as it is', () => {
  for (const text of ['If a < b and 2 * 3 * 4 = 24?', 'Print arr[i] and arr[b]', '<b>tag</b> &lt;i&gt;', 'open [b] only', 'close [/i] only', 'यह *क्या* है?\nline 2']) {
    assert.deepEqual(formatRuns(text), [run(text)]);
    assert.equal(plainText(text), text);
  }
  assert.deepEqual(formatRuns(undefined), []);
});

test('markers become bold and italic, also when they overlap', () => {
  assert.deepEqual(formatRuns('Which is [b]not[/b] [i]true[/i]?'), [run('Which is '), run('not', true), run(' '), run('true', false, true), run('?')]);
  assert.deepEqual(formatRuns('[b]one [i]two[/b] three[/i]'), [run('one ', true), run('two', true, true), run(' three', false, true)]);
  assert.deepEqual(formatRuns('arr[i] is [i]x[/i]'), [run('arr[i] is '), run('x', false, true)]);
});

test('the buttons turn a style on and off for the selected words', () => {
  assert.equal(toggle('Which is not true', 'not', 'bold'), 'Which is [b]not[/b] true');
  assert.equal(toggle('Which is not true', ' not ', 'italic'), 'Which is [i]not[/i] true');
  assert.equal(toggle('Which is [b]not[/b] true', 'not', 'bold'), 'Which is not true');
  assert.equal(toggle('Which is [b]not[/b] true', 'not', 'italic'), 'Which is [b][i]not[/i][/b] true');
  assert.equal(toggle('[b]one two[/b] three', 'two[/b] three', 'bold'), '[b]one two three[/b]');
  assert.equal(toggle('[b]one two[/b]', 'two', 'bold'), '[b]one [/b]two');
  assert.equal(toggle('सही उत्तर चुनें', 'उत्तर', 'bold'), 'सही [b]उत्तर[/b] चुनें');
});

test('a cursor formats its word, and empty text gives nothing', () => {
  assert.deepEqual(toggleFormat('pick one', 6, 6, 'bold'), { text: 'pick [b]one[/b]', start: 8, end: 11 });
  assert.equal(toggleFormat('', 0, 0, 'bold'), null);
  assert.equal(toggleFormat('a  b', 2, 2, 'bold'), null);
});
