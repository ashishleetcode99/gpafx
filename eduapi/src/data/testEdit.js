import { db } from './dbStore.js';
import { HIGHEST_MAX_WARNINGS, isQuestionList, isValidMaxWarnings, marksFor, parseExamTime } from './examRules.js';
import { scoreAnswers } from './examGrading.js';
import { cleanTitle } from './testTitle.js';

// Editing a published test. Students' saved answers point at a question's place in the paper
// and an option's place in the question, so once a student has started, those places are fixed.

const QUESTION_FIELDS = [
  'question', 'questionHi', 'options', 'optionsHi', 'correctAnswer', 'marks', 'negativeMarks',
  'imageUrl', 'explanation', 'explanationHi', 'sectionId', 'sectionName',
];

const round2 = (n) => Number(n.toFixed(2));
const isStaffId = (id) => ['teacher', 'admin'].includes((db.getUserById(id) || db.getUserByEmail(id))?.role);

const openSessions = (test) => db.getOpenExamSessions().filter((s) => s.testId === test.id && s.deadlineAt);

/** A teacher's own trial of the test does not count, only students do. */
export const studentsTaking = (test) => openSessions(test).filter((s) => !isStaffId(s.studentId)).length;
export const questionsLocked = (test) =>
  studentsTaking(test) > 0 || db.getAttemptsByTest(test.id).some((a) => !isStaffId(a.studentId));

const optionText = (option) => String(option).replace(/^\s*[A-Da-d]\)\s*/, '').trim().toLowerCase();

/** True when an option now stands where a different option stood before. */
const optionsMoved = (before = [], after = []) => {
  const old = before.map(optionText);
  const now = after.map(optionText);
  return old.length !== now.length || now.some((text, i) => text !== old[i] && old.includes(text));
};

function questionError(q, number) {
  const name = `Question ${number}`;
  if (!String(q.question || q.text || '').trim()) return `${name} has no text.`;
  if (q.blankAnswer) return null;
  const options = Array.isArray(q.options) ? q.options : [];
  if (options.length < 2 || options.some((o) => !optionText(o))) return `${name} needs all its options filled in.`;
  if (!Number.isInteger(q.correctAnswer) || q.correctAnswer < 0 || q.correctAnswer >= options.length) return `${name} has no correct answer marked.`;
  if (!Number.isFinite(q.marks) || q.marks <= 0) return `${name} needs marks above 0.`;
  if (!Number.isFinite(q.negativeMarks) || q.negativeMarks < 0) return `${name} has wrong negative marks.`;
  return null;
}

/**
 * Builds the new questions. Each sent question names its old place in `sourceIndex` (none for a
 * new one); a question sent with nothing else stays exactly as it was saved.
 */
function editQuestions(test, sent, locked) {
  const old = test.questions || [];
  if (!Array.isArray(sent) || !sent.length) return { error: 'The test needs at least one question.' };
  if (!isQuestionList(sent)) return { error: 'One of the questions is empty or could not be read.' };

  const hasFields = (q) => QUESTION_FIELDS.some((f) => q?.[f] !== undefined);
  const samePlaces = sent.length === old.length && sent.every((q, i) => q?.sourceIndex === i);
  if (samePlaces && !sent.some(hasFields)) return {};
  if (locked && !samePlaces) {
    return { status: 409, error: 'Students have already taken this test, so questions cannot be added, removed or moved. You can still correct the text, options, answer and marks.' };
  }

  const sectionOf = (q) => q.sectionName || q.section || test.subject || 'General';
  const sectionIds = new Map();
  (test.sections || []).forEach((s) => sectionIds.set(s.name, s.id));
  old.forEach((q) => { if (q?.sectionId) sectionIds.set(sectionOf(q), q.sectionId); });

  const used = new Set();
  const questions = [];
  for (const [i, item] of sent.entries()) {
    const from = item?.sourceIndex;
    const source = from === undefined || from === null ? null : old[from];
    if (source === undefined || (source && used.has(from))) return { error: 'The questions did not match the saved test. Open it again and retry.' };
    if (source) used.add(from);

    // Marks are written out, because a question without its own takes a share of the old total
    const base = source ? { ...source, ...marksFor(test, source) } : {};
    if (source && base.correctAnswer === undefined && base.correct !== undefined) base.correctAnswer = base.correct;
    const question = { ...base };
    if (!source || hasFields(item)) {
      for (const field of QUESTION_FIELDS) {
        if (item[field] === null) delete question[field];
        else if (item[field] !== undefined) question[field] = item[field];
      }
      const error = questionError(question, i + 1);
      if (error) return { error };
      if (locked && optionsMoved(source?.options, question.options)) {
        return { status: 409, error: `Question ${i + 1}: students have already answered by option place, so options cannot change places. Mark a different correct answer instead.` };
      }
    }
    delete question.correct;
    question.sectionName = sectionOf(question);
    question.sectionId = sectionIds.get(question.sectionName) || question.sectionId || `sec_${question.sectionName.replace(/\s+/g, '_').toLowerCase()}`;
    sectionIds.set(question.sectionName, question.sectionId);
    question.id = locked && source?.id !== undefined ? source.id : i + 1;
    questions.push(question);
  }

  const sections = [];
  for (const q of questions) {
    let section = sections.find((s) => s.id === q.sectionId);
    if (!section) {
      section = { ...(test.sections || []).find((s) => s.id === q.sectionId), id: q.sectionId, name: q.sectionName, questionsCount: 0 };
      sections.push(section);
    }
    section.questionsCount += 1;
  }

  return {
    moved: !samePlaces,
    patch: {
      questions,
      sections,
      totalQuestions: questions.length,
      totalMarks: round2(questions.reduce((sum, q) => sum + q.marks, 0)),
    },
  };
}

/** Checks the other settings. Only the fields named here can be changed. */
function editSettings(test, sent) {
  const patch = {};
  for (const field of ['title', 'stream', 'subject', 'batch']) {
    if (sent[field] === undefined) continue;
    patch[field] = field === 'title' ? cleanTitle(sent.title) : String(sent[field]).trim();
    if (!patch[field]) return { error: `The ${field} cannot be empty.` };
  }
  if (sent.summary !== undefined) patch.summary = String(sent.summary);
  if (Array.isArray(sent.instructions) && sent.instructions.length) patch.instructions = sent.instructions.map(String);
  if (sent.duration !== undefined) {
    patch.duration = Number(sent.duration);
    if (!Number.isInteger(patch.duration) || patch.duration < 1) return { error: 'Duration must be a whole number of minutes.' };
  }
  if (sent.maxAttempts !== undefined) {
    patch.maxAttempts = Number(sent.maxAttempts);
    if (!Number.isInteger(patch.maxAttempts) || patch.maxAttempts < 1) return { error: 'Max attempts must be 1 or more.' };
  }
  if (sent.maxWarnings !== undefined) {
    patch.maxWarnings = Number(sent.maxWarnings);
    if (!isValidMaxWarnings(patch.maxWarnings)) return { error: `Warnings allowed must be a whole number from 1 to ${HIGHEST_MAX_WARNINGS}.` };
  }
  for (const field of ['startTime', 'endTime']) {
    if (sent[field] === undefined) continue;
    patch[field] = sent[field] || null;
    if (patch[field] && !parseExamTime(patch[field])) return { error: 'The start or end time could not be read.' };
  }
  const { startTime, endTime } = { ...test, ...patch };
  if (startTime && endTime && parseExamTime(endTime) <= parseExamTime(startTime)) return { error: 'The end time must be after the start time.' };
  for (const field of ['proctored', 'shuffleQuestions', 'shuffleOptions']) {
    if (sent[field] !== undefined) patch[field] = Boolean(sent[field]);
  }
  return { patch };
}

/** Gives students who already submitted the marks of the corrected paper. Returns how many scores changed. */
function regrade(test, moved) {
  const attempts = db.getAttemptsByTest(test.id);
  let changed = 0;
  for (const attempt of attempts) {
    // After questions moved only a teacher's own trial can be here, and its answers no longer fit
    if (moved || !(attempt.selectedAnswers || attempt.answers)) continue;
    const result = scoreAnswers(test, attempt.selectedAnswers || attempt.answers, attempt.questionStatus);
    if (result.score !== attempt.score) changed += 1;
    db.updateAttempt(attempt.id, result);
  }
  if (attempts.length) {
    const average = db.getAttemptsByTest(test.id).reduce((sum, a) => sum + (Number(a.score) || 0), 0) / attempts.length;
    db.updateMockTest(test.id, { avgScore: `${average.toFixed(1)}/${test.totalMarks}` });
  }
  return changed;
}

/** Saves an edit. Returns { test, regraded } or { status, error }, in which case nothing was changed. */
export function editTest(test, sent = {}) {
  if ((sent.baseEditedAt || null) !== (test.editedAt || null)) {
    return { status: 409, error: 'This test was changed somewhere else after you opened it. Open it again and retry.' };
  }
  const settings = editSettings(test, sent);
  if (settings.error) return { status: 400, ...settings };

  const { proctored = test.proctored, maxWarnings = test.maxWarnings } = settings.patch;
  const rulesChanged = (proctored !== false) !== (test.proctored !== false) || (test.maxWarnings !== undefined && maxWarnings !== test.maxWarnings);
  if (rulesChanged && studentsTaking(test)) {
    return { status: 409, error: 'A student is taking this test right now, so proctoring and warnings cannot be changed until they finish.' };
  }

  const edited = sent.questions === undefined ? {} : editQuestions(test, sent.questions, questionsLocked(test));
  if (edited.error) return { status: 400, ...edited };

  const saved = db.updateMockTest(test.id, { ...settings.patch, ...edited.patch, editedAt: new Date().toISOString() });
  // Only a teacher's own trial can be open when questions moved; it starts again on the new paper
  if (edited.moved) openSessions(test).forEach((s) => db.clearExamSession(test.id, s.studentId));
  const regraded = edited.patch ? regrade(saved, edited.moved) : 0;
  return { test: db.getMockTestById(test.id), regraded };
}
