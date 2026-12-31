import { db } from './dbStore.js';

const TITLE = 'Exam Results Released: ';

/** The test whose results a notification announces, or null for any other notification. */
export const resultAlertTestId = (n) =>
  (typeof n.title === 'string' && typeof n.actionUrl === 'string' && n.title.startsWith(TITLE)
    && n.actionUrl.match(/^\/mock-tests\/([^/]+)\/result$/)?.[1]) || null;

const alertsFor = (testId) => db.getNotifications().filter((n) => resultAlertTestId(n) === testId);

/** Tells students their results are out. With no attempts yet there is no result to announce. */
export function announceResults(test, sender) {
  if (db.getAttemptsByTest(test.id).length === 0) return null;
  return db.createNotification({
    title: `${TITLE}${test.title}`,
    message: `Your evaluated scorecard, section-wise marks, and official solution keys for "${test.title}" are now live.`,
    category: 'exams',
    targetAudience: 'students',
    courseId: test.courseId,
    senderRole: sender?.role || 'admin',
    senderName: sender?.name || 'GPA Examination Cell',
    priority: 'high',
    actionUrl: `/mock-tests/${test.id}/result`,
  });
}

/**
 * Whether this alert is the one that announces a released result of this account.
 * Each attempt is announced by the first alert after it, so alerts sent before the student
 * took the test, and repeats from holding and releasing again, stay hidden.
 */
export function announcesOwnResult(user, alert, testId) {
  if (db.getMockTestById(testId)?.resultsReleased !== true) return false;
  const ids = [user.id, user.email].filter(Boolean).map((v) => String(v).toLowerCase());
  const own = db.getAttemptsByTest(testId).filter((a) => ids.includes(String(a.studentId).toLowerCase()));
  // getNotifications is newest first, so the last match is the earliest alert
  return own.some((a) => alertsFor(testId)
    .findLast((n) => new Date(n.createdAt) >= new Date(a.submittedAt || 0))?.id === alert.id);
}
