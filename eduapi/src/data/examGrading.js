import crypto from 'node:crypto';
import { db } from './dbStore.js';
import { isPastDeadline, marksFor, mergeViolationLog, warningsUsedUp } from './examRules.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

const SWEEP_MS = 30 * 1000;

/** Marks the answers against the paper as it is now. Also used again when a teacher corrects the paper. */
export function scoreAnswers(test, selectedAnswers = {}, questionStatus = {}) {
  // Server-side TCS iON objective & section-wise evaluation
  let correctCount = 0;
  let wrongCount = 0;
  let rawScore = 0;
  const questions = test.questions || [];
  const sectionBuckets = {};

  questions.forEach((saved, idx) => {
    const q = saved || {}; // an empty question keeps its place, because answers point at places
    const secId = q.sectionId || q.section || "sec_general";
    const secName = q.sectionName || q.section || test.subject || "General";
    if (!sectionBuckets[secId]) {
      sectionBuckets[secId] = {
        sectionId: secId,
        sectionName: secName,
        total: 0,
        answered: 0,
        correct: 0,
        wrong: 0,
        unattempted: 0,
        score: 0,
      };
    }
    sectionBuckets[secId].total += 1;

    const studentAnswer = selectedAnswers[idx] !== undefined ? selectedAnswers[idx] : selectedAnswers[String(idx)];
    const qStatus = questionStatus[idx] || questionStatus[String(idx)];
    // Per TCS rule: 'marked' without answer is not evaluated, 'answered' & 'answered_marked' with valid response are evaluated
    const hasValidAnswer = studentAnswer !== undefined && studentAnswer !== null && studentAnswer !== "";
    const { marks: posMarks, negativeMarks: negMarks } = marksFor(test, q);

    if (hasValidAnswer && qStatus !== "marked") {
      sectionBuckets[secId].answered += 1;
      const expectedIdx = q.correctAnswer !== undefined ? q.correctAnswer : q.correct;
      let isCorrect = false;
      if (typeof studentAnswer === 'number' && typeof expectedIdx === 'number') {
        isCorrect = studentAnswer === expectedIdx;
      } else if (typeof studentAnswer === 'string' && q.blankAnswer) {
        isCorrect = studentAnswer.trim().toLowerCase() === String(q.blankAnswer).trim().toLowerCase();
      }
      if (isCorrect) {
        correctCount++;
        rawScore += posMarks;
        sectionBuckets[secId].correct += 1;
        sectionBuckets[secId].score += posMarks;
      } else {
        wrongCount++;
        rawScore -= negMarks;
        sectionBuckets[secId].wrong += 1;
        sectionBuckets[secId].score -= negMarks;
      }
    } else {
      sectionBuckets[secId].unattempted += 1;
    }
  });

  const sectionResults = Object.values(sectionBuckets).map((s) => ({
    ...s,
    score: parseFloat(Math.max(0, s.score).toFixed(2)),
  }));
  const attemptedCount = correctCount + wrongCount;
  const unattempted = Math.max(0, questions.length - attemptedCount);
  const score = Math.max(0, parseFloat(rawScore.toFixed(2)));
  const totalMarks = test.totalMarks || questions.length || 100;
  const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
  const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

  return {
    totalQuestions: questions.length,
    answeredCount: attemptedCount,
    correctCount,
    wrongCount,
    unattempted,
    score,
    totalScore: score,
    marks: score,
    totalMarks,
    accuracy,
    percentage,
    sectionResults,
  };
}

/** Grades an open attempt, saves the result and closes the attempt. `sent` is what the browser submitted. */
export function gradeAttempt(test, session, sent = {}, submittedAt = new Date()) {
  // After the deadline or the last warning, only the answers already saved on the server count
  const { studentId } = session;
  const isLate = isPastDeadline(session);
  const source = isLate || warningsUsedUp(test, session) ? session : sent;
  const selectedAnswers = source.selectedAnswers || {};
  const questionStatus = source.questionStatus || {};
  const violationLog = mergeViolationLog(session.violationLog, sent.violationLog);
  const violationsCount = Math.max(session.violationsCount || 0, Number(sent.violationsCount) || 0, violationLog.length);
  const violationTerminated = sent.violationTerminated === true || warningsUsedUp(test, { violationsCount });
  const endedAt = Math.min(Date.now(), Date.parse(session.deadlineAt));
  const timeSpent = Math.max(0, Math.round((endedAt - Date.parse(session.startedAt)) / 1000));

  const graded = scoreAnswers(test, selectedAnswers, questionStatus);
  const { score, totalMarks, correctCount, totalQuestions } = graded;

  const user = db.getUserById(studentId) || db.getUserByEmail(studentId);

  const resultData = {
    id: `attempt_${crypto.randomUUID()}`,
    studentId,
    rollNo: user?.rollNo || user?.id || (studentId.startsWith('std_') ? studentId : `GPA-${studentId.slice(0, 6)}`),
    name: user?.name || (studentId.includes('@') ? studentId.split('@')[0] : studentId),
    email: user?.email || (studentId.includes('@') ? studentId : ''),
    candidateName: user?.name || (studentId.includes('@') ? studentId.split('@')[0] : studentId),
    candidateEmail: user?.email || (studentId.includes('@') ? studentId : ''),
    branch: user?.branch || user?.targetExam || "Aptitude & Reasoning",
    testId: test.id,
    testTitle: test.title,
    subject: test.subject,
    ...graded,
    timeSpent,
    violations: violationsCount,
    warnings: violationsCount,
    violationLog,
    takeovers: violationTerminated ? 1 : 0,
    longAbsences: Number(sent.longAbsences) || 0,
    leftToGrade: 0,
    terminated: violationTerminated,
    selectedAnswers,
    answers: selectedAnswers,
    questionStatus,
    submittedAt: submittedAt.toISOString(),
    lateSubmission: isLate
  };

  // Record attempt persistently and clear active exam session
  db.recordAttempt(resultData);
  db.clearExamSession(test.id, studentId);
  recordAuditLog({
    action: 'MOCK_TEST_SUBMITTED',
    actorId: user?.id || studentId,
    actorRole: user?.role || 'student',
    targetId: test.id,
    details: `Score ${score}/${totalMarks} (${correctCount}/${totalQuestions} correct, ${violationsCount} warnings)`,
    status: violationTerminated ? 'terminated' : 'success',
  });

  return resultData;
}

/**
 * Submits attempts whose time ran out while the student was away, using the answers saved so
 * far. Without this the teacher would never see that the student took the test.
 */
export async function closeExpiredAttempts() {
  for (const session of db.getOpenExamSessions()) {
    if (!session.deadlineAt || !isPastDeadline(session)) continue;
    const test = db.getMockTestById(session.testId);
    const user = db.getUserById(session.studentId);
    if (!test || !user || user.role !== 'student') continue;
    const claimed = await db.claimExamSession(session);
    if (claimed) gradeAttempt(test, claimed, {}, new Date(claimed.deadlineAt));
  }
}

/** Starts only after the saved data has loaded, so an old local copy is never graded. */
export async function startExpiredAttemptSweep() {
  await db.ready;
  const sweep = async () => {
    try {
      await closeExpiredAttempts();
    } catch (err) {
      console.error('Could not submit expired exam attempts:', err);
    }
    setTimeout(sweep, SWEEP_MS).unref();
  };
  await sweep();
}
