// Rules for when an exam may be taken and for how long. The server clock decides, never the browser.

// Lets answers sent in the last second still arrive
export const SUBMIT_GRACE_MS = 30 * 1000;

// Teachers pick times in India, but the browser sends them without a time zone
// and the live server runs in UTC.
export function parseExamTime(value) {
  if (!value) return null;
  const text = String(value);
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/i.test(text);
  const time = Date.parse(hasZone ? text : `${text}+05:30`);
  return Number.isNaN(time) ? null : time;
}

const formatTime = (time) =>
  `${new Date(time).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })} IST`;

/** Why a new attempt may not begin now, or null when it may. */
export function startBlockedReason(test, attemptsUsed, now = Date.now()) {
  const opensAt = parseExamTime(test.startTime);
  const closesAt = parseExamTime(test.endTime);
  if (opensAt && now < opensAt) return `This test opens on ${formatTime(opensAt)}.`;
  if (closesAt && now >= closesAt) return `This test closed on ${formatTime(closesAt)}.`;
  const limit = Number(test.maxAttempts) || 0; // 0: no limit was ever set for this test
  if (limit && attemptsUsed >= limit) {
    return limit === 1
      ? 'You have already taken this test. Only 1 attempt is allowed.'
      : `You have used all ${limit} attempts for this test.`;
  }
  return null;
}

/** An attempt ends after the test's duration, or when the test closes if that is sooner. */
export function deadlineFor(test, startedAt, seconds = (test.duration || 120) * 60) {
  const byDuration = startedAt + seconds * 1000;
  const closesAt = parseExamTime(test.endTime);
  return closesAt ? Math.min(byDuration, closesAt) : byDuration;
}

export const secondsLeft = (session, now = Date.now()) =>
  Math.max(0, Math.ceil((Date.parse(session.deadlineAt) - now) / 1000));

export const isPastDeadline = (session, now = Date.now()) =>
  now > Date.parse(session.deadlineAt) + SUBMIT_GRACE_MS;

/** Marks for a right and a wrong answer. A question without its own marks gets an equal share of the total. */
export function marksFor(test, question) {
  const count = test.questions?.length;
  const marks = typeof question?.marks === 'number' ? question.marks : test.totalMarks && count ? test.totalMarks / count : 1;
  const negativeMarks = typeof question?.negativeMarks === 'number' ? question.negativeMarks : marks * 0.25;
  return { marks, negativeMarks };
}

/** Whether these can be saved as a paper: a list with at least one question, and nothing in it but questions. */
export const isQuestionList = (questions) =>
  Array.isArray(questions) && questions.length > 0 && questions.every((q) => q && typeof q === 'object' && !Array.isArray(q));

/** Each different marking in the paper, as shown to students. Most papers have just one. */
export function markingOf(test) {
  const found = new Map();
  for (const question of Array.isArray(test.questions) ? test.questions : []) {
    if (!question) continue; // one empty question saved earlier must not break the whole list
    const { marks, negativeMarks } = marksFor(test, question);
    const shown = { marks: Number(marks.toFixed(2)), negativeMarks: Number(negativeMarks.toFixed(2)) };
    found.set(`${shown.marks}/${shown.negativeMarks}`, shown);
  }
  return [...found.values()];
}

// A proctored test is submitted when a student reaches this many warnings, unless the teacher chose another number
export const DEFAULT_MAX_WARNINGS = 3;
export const HIGHEST_MAX_WARNINGS = 20;

export const isValidMaxWarnings = (value) =>
  Number.isInteger(value) && value >= 1 && value <= HIGHEST_MAX_WARNINGS;

const MAX_LOGGED_VIOLATIONS = 50;

/**
 * Adds the browser's new entries to the saved log. Saved entries never change, and the time
 * is the server's. The page can only report honestly, so this is evidence, not proof.
 */
export function mergeViolationLog(saved, sent, now = Date.now()) {
  const kept = Array.isArray(saved) ? saved : [];
  const added = (Array.isArray(sent) ? sent.slice(kept.length, MAX_LOGGED_VIOLATIONS) : []).map((entry) => ({
    type: /^[a-z_]{1,30}$/.test(entry?.type) ? entry.type : 'other',
    at: new Date(now).toISOString(),
  }));
  return [...kept, ...added];
}

export const warningsUsedUp = (test, session) =>
  test.proctored !== false && (session.violationsCount || 0) >= (test.maxWarnings || DEFAULT_MAX_WARNINGS);
