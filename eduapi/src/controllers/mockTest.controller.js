import { db } from '../data/dbStore.js';
import { canManageMaterial, canUseMaterial, courseForMaterial } from '../data/courseAccess.js';
import { DEFAULT_MAX_WARNINGS, HIGHEST_MAX_WARNINGS, deadlineFor, isPastDeadline, isQuestionList, isValidMaxWarnings, markingOf, marksFor, secondsLeft, startBlockedReason, mergeViolationLog, warningsUsedUp } from '../data/examRules.js';
import { gradeAttempt } from '../data/examGrading.js';
import { editTest, questionsLocked } from '../data/testEdit.js';
import { cleanTitle } from '../data/testTitle.js';
import { announceResults } from '../data/resultAlerts.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

const isStaffUser = (user) => user?.role === 'teacher' || user?.role === 'admin';

const NOT_BOUGHT = 'This test is for students of its course. Buy the course to take it.';
const REMOVED_FOR_WARNINGS = 'Your last attempt was submitted because you reached the warning limit. You cannot take this test again.';
const NOT_YOURS = 'This test belongs to another teacher.';

/** Sends a teacher away from another teacher's test. Returns whether it answered. */
const refusedAsOther = (req, res, test) => {
  if (canManageMaterial(req.authUser, test)) return false;
  res.status(403).json({ success: false, message: NOT_YOURS });
  return true;
};

// Everything that would reveal the right option before results are released
const stripAnswerKey = ({ correctAnswer, correct, blankAnswer, explanation, explanationHi, ...question }) => question;

// Older questions carry no marks of their own, so students are told what the grading will use
const withMarks = (test) => ({
  ...test,
  marking: markingOf(test),
  questions: (Array.isArray(test.questions) ? test.questions : []).map((q) => {
    const { marks, negativeMarks } = marksFor(test, q);
    return { ...q, marks: Number(marks.toFixed(2)), negativeMarks: Number(negativeMarks.toFixed(2)) };
  }),
});

const withoutAnswerKeys = (test) => {
  const marked = withMarks(test);
  return { ...marked, questions: marked.questions.map(stripAnswerKey) };
};

// Shown to students who have not started: the paper itself stays on the server
const withoutQuestions = (test) => ({
  ...test,
  marking: markingOf(test),
  totalQuestions: test.totalQuestions || test.questions?.length || 0,
  questions: [],
});

const studentKey = (user) => user.email || user.id;

const ownAttempts = (testId, user) => {
  const ids = [user.id, user.email].filter(Boolean).map((v) => String(v).toLowerCase());
  return db.getAttemptsByTest(testId).filter((a) => ids.includes(String(a.studentId).toLowerCase()));
};

// Applies whatever the attempt limit is. An admin allows a retake by deleting that attempt.
const wasRemovedForWarnings = (attempts) => attempts.some((a) => a.terminated === true);

const withServerClock = (session) =>
  session.deadlineAt ? { ...session, remainingSeconds: secondsLeft(session) } : session;

const findOwnAttempt = (testId, user) =>
  db.getAttemptByTest(testId, user.email) || db.getAttemptByTest(testId, user.id);

export const formatParticipantTelemetry = (attempt) => {
  const user = db.getUserById(attempt.studentId) || db.getUserByEmail(attempt.studentId);
  const test = db.getMockTestById(attempt.testId);
  const studentName = attempt.candidateName || attempt.name || user?.name || (attempt.studentId?.includes('@') ? attempt.studentId.split('@')[0] : attempt.studentId);
  const studentEmail = attempt.candidateEmail || attempt.email || user?.email || (attempt.studentId?.includes('@') ? attempt.studentId : '');

  const warnings = attempt.warnings !== undefined ? attempt.warnings : (attempt.violations || 0);
  const takeovers = attempt.takeovers !== undefined ? attempt.takeovers : (attempt.terminated ? 1 : 0);
  const longAbsences = attempt.longAbsences !== undefined ? attempt.longAbsences : 0;
  const leftToGrade = attempt.leftToGrade !== undefined ? attempt.leftToGrade : 0;

  return {
    id: attempt.id,
    studentId: attempt.studentId,
    rollNo: attempt.rollNo || user?.rollNo || user?.id || (attempt.studentId?.startsWith('std_') ? attempt.studentId : `GPA-${attempt.studentId?.slice(0, 6) || 'STD'}`),
    name: studentName,
    candidateName: studentName,
    email: studentEmail,
    candidateEmail: studentEmail,
    branch: attempt.branch || user?.branch || user?.targetExam || "Aptitude & Reasoning",
    marks: attempt.marks !== undefined ? attempt.marks : (attempt.score || 0),
    score: attempt.score !== undefined ? attempt.score : 0,
    totalScore: attempt.totalScore !== undefined ? attempt.totalScore : (attempt.score || 0),
    totalMarks: attempt.totalMarks || test?.totalMarks || 100,
    totalQuestions: attempt.totalQuestions || test?.questions?.length || 0,
    answeredCount: attempt.answeredCount || 0,
    correctCount: attempt.correctCount || 0,
    wrongCount: attempt.wrongCount || 0,
    unattempted: attempt.unattempted || 0,
    accuracy: attempt.accuracy || 0,
    percentage: attempt.percentage || 0,
    sectionResults: attempt.sectionResults || [],
    questionStatus: attempt.questionStatus || {},
    warnings,
    violations: warnings,
    violationLog: attempt.violationLog || [],
    takeovers,
    terminated: attempt.terminated || false,
    longAbsences,
    leftToGrade,
    submittedAt: attempt.submittedAt || new Date().toISOString(),
    selectedAnswers: attempt.selectedAnswers || attempt.answers || {},
    answers: attempt.answers || attempt.selectedAnswers || {},
    timeSpent: attempt.timeSpent || 0,
    testId: attempt.testId,
    testTitle: attempt.testTitle || test?.title || "Mock Test",
    resultsReleased: test?.resultsReleased === true,
  };
};

export const getMockTests = (req, res) => {
  try {
    const { category } = req.query;
    let list = db.getMockTests().map((t, idx) => ({
      ...t,
      testCode: t.testCode || `GPA-${String(t.id || idx + 1).toUpperCase().replace(/^TEST_/, 'T')}`,
      resultsReleased: t.resultsReleased === true,
      holdResults: t.resultsReleased !== true,
    }));

    if (category && category.toLowerCase() !== "all") {
      list = list.filter(t => 
        t.subject?.toLowerCase().includes(category.toLowerCase()) ||
        t.category?.toLowerCase() === category.toLowerCase()
      );
    }

    // Staff get the tests they manage; students and visitors the free ones and those of their courses
    list = isStaffUser(req.authUser)
      ? list.filter((t) => canManageMaterial(req.authUser, t)).map((t) => ({ ...t, marking: markingOf(t) }))
      : list.filter((t) => canUseMaterial(req.authUser, t)).map(withoutQuestions);

    return res.json({ success: true, count: list.length, data: list });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMockTestById = (req, res) => {
  try {
    const { id } = req.params;
    const { mode } = req.query; // 'take' or 'review'
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: "Mock test not found" });
    }

    const isStaff = isStaffUser(req.authUser);
    if (isStaff && refusedAsOther(req, res, test)) return undefined;
    const ownAttempt = req.authUser && findOwnAttempt(test.id, req.authUser);
    if (!isStaff && !ownAttempt && !(req.authUser && db.getExamSession(test.id, studentKey(req.authUser)))) {
      if (!canUseMaterial(req.authUser, test)) {
        return res.status(403).json({ success: false, message: NOT_BOUGHT, courseId: test.courseId });
      }
      return res.json({ success: true, data: { ...withoutQuestions(test), attemptsUsed: 0 } });
    }
    const attempts = ownAttempts(test.id, req.authUser);
    const history = { attemptsUsed: attempts.length, removedForWarnings: !isStaff && wasRemovedForWarnings(attempts) };

    // Answer keys go only to staff, or to a student reviewing their own
    // submitted attempt after the results have been released.
    const canReview = isStaff || (test.resultsReleased === true && ownAttempt);
    if (mode === 'take' || !canReview) {
      return res.json({ success: true, data: { ...withoutAnswerKeys(test), ...history } });
    }

    const staffInfo = isStaff ? { questionsLocked: questionsLocked(test) } : {};
    return res.json({ success: true, data: { ...withMarks(test), ...history, ...staffInfo } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getExamSession = (req, res) => {
  try {
    const { id } = req.params;
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Mock test not found' });
    }
    const studentId = req.authUser?.email || req.authUser?.id;
    const session = db.getExamSession(test.id, studentId);
    return res.json({
      success: true,
      data: session && withServerClock(session),
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/mock-tests/:id/start
 * Begins an attempt, or resumes the open one. This is the only place a student gets the
 * questions of a test they have not taken yet.
 */
export const startExam = (req, res) => {
  try {
    const test = db.getMockTestById(req.params.id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Mock test not found' });
    }
    if (isStaffUser(req.authUser) && refusedAsOther(req, res, test)) return undefined;
    const studentId = studentKey(req.authUser);
    let session = db.getExamSession(test.id, studentId);

    // An open attempt can always be reopened; its own deadline still applies
    if (!session?.deadlineAt) {
      let blocked = null;
      if (!isStaffUser(req.authUser)) {
        const attempts = ownAttempts(test.id, req.authUser);
        if (!canUseMaterial(req.authUser, test)) blocked = NOT_BOUGHT;
        else if (wasRemovedForWarnings(attempts)) blocked = REMOVED_FOR_WARNINGS;
        else blocked = startBlockedReason(test, attempts.length);
      }
      if (blocked) return res.status(403).json({ success: false, message: blocked });

      const now = Date.now();
      session = db.upsertExamSession({
        testId: test.id,
        studentId,
        startedAt: new Date(now).toISOString(),
        deadlineAt: new Date(deadlineFor(test, now)).toISOString(),
      });
    }

    return res.json({
      success: true,
      data: { test: withoutAnswerKeys(test), session: withServerClock(session) },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const syncExamSession = (req, res) => {
  try {
    const { id } = req.params;
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: 'Mock test not found' });
    }
    const studentId = studentKey(req.authUser);
    const session = db.getExamSession(test.id, studentId);
    if (!session?.deadlineAt) {
      return res.status(409).json({ success: false, message: 'This test has not been started.' });
    }
    if (isPastDeadline(session)) {
      return res.status(409).json({ success: false, message: 'Time is over. Answers can no longer be changed.' });
    }
    if (warningsUsedUp(test, session)) {
      return res.status(409).json({ success: false, message: 'The warning limit was reached. Answers can no longer be changed.' });
    }
    const { selectedAnswers, questionStatus, currentQuestionIndex, currentSection, violationsCount } = req.body || {};
    const violationLog = mergeViolationLog(session.violationLog, req.body?.violationLog);

    const saved = db.upsertExamSession({
      testId: test.id,
      studentId,
      selectedAnswers: selectedAnswers || {},
      questionStatus: questionStatus || {},
      currentQuestionIndex: Number(currentQuestionIndex) || 0,
      currentSection: currentSection || null,
      violationsCount: Math.max(session.violationsCount || 0, Number(violationsCount) || 0, violationLog.length),
      violationLog,
    });

    return res.json({
      success: true,
      data: withServerClock(saved),
      syncedAt: saved.lastSyncedAt,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

const sendSubmitted = (req, res, test, resultData) => {
  const isReleased = test.resultsReleased === true;
  const isStaff = isStaffUser(req.authUser);
  const responsePayload = !isReleased && !isStaff
    ? {
        id: resultData.id,
        testId: resultData.testId,
        testTitle: resultData.testTitle,
        totalQuestions: resultData.totalQuestions,
        answeredCount: resultData.answeredCount,
        totalMarks: resultData.totalMarks,
        timeSpent: resultData.timeSpent,
        violations: resultData.violations,
        terminated: resultData.terminated,
        violationTerminated: resultData.terminated,
        submittedAt: resultData.submittedAt,
        resultsReleased: false,
        lateSubmission: resultData.lateSubmission,
        pendingRelease: true,
      }
    : {
        ...resultData,
        resultsReleased: isReleased,
        pendingRelease: !isReleased,
      };

  return res.status(200).json({
    success: true,
    message: isReleased || isStaff
      ? "Test submitted and evaluated successfully"
      : "Test submitted! Results will be visible after Faculty or Admin review.",
    data: responsePayload
  });
};

export const submitMockTest = (req, res) => {
  try {
    const { id } = req.params;
    const studentId = studentKey(req.authUser);
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: "Mock test not found" });
    }

    const session = db.getExamSession(test.id, studentId);
    if (!session?.deadlineAt) {
      // The first submit may have been saved while its reply was lost, so a retry gets that result
      const previous = findOwnAttempt(test.id, req.authUser);
      if (previous) return sendSubmitted(req, res, test, previous);
      return res.status(409).json({ success: false, message: 'This test has not been started.' });
    }

    const resultData = gradeAttempt(test, session, req.body);
    return sendSubmitted(req, res, test, resultData);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMockTestResult = (req, res) => {
  try {
    const { id } = req.params;
    const test = db.getMockTestById(id);
    const testId = test?.id || id;
    // Students can only ever read their own result; staff may ask for anyone's
    if (isStaffUser(req.authUser) && test && refusedAsOther(req, res, test)) return undefined;
    const attempt = isStaffUser(req.authUser) && req.query.studentId
      ? db.getAttemptByTest(testId, req.query.studentId)
      : findOwnAttempt(testId, req.authUser);

    if (!attempt) {
      return res.json({ success: true, data: null });
    }

    const isReleased = test?.resultsReleased === true;
    const isStaff = req.authUser?.role === 'teacher' || req.authUser?.role === 'admin';

    if (!isReleased && !isStaff) {
      return res.json({
        success: true,
        data: {
          id: attempt.id,
          testId: attempt.testId,
          testTitle: attempt.testTitle || test?.title,
          totalQuestions: attempt.totalQuestions,
          answeredCount: attempt.answeredCount,
          totalMarks: attempt.totalMarks,
          timeSpent: attempt.timeSpent,
          violations: attempt.violations ?? attempt.warnings ?? 0,
          terminated: attempt.terminated || false,
          violationTerminated: attempt.terminated || false,
          submittedAt: attempt.submittedAt,
          lateSubmission: attempt.lateSubmission || false,
          resultsReleased: false,
          pendingRelease: true,
        },
      });
    }

    return res.json({
      success: true,
      data: {
        ...attempt,
        resultsReleased: isReleased,
        pendingRelease: !isReleased,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/mock-tests
 * Creates and publishes a mock test paper with proctoring and scheduling configuration
 */
export const createMockTest = (req, res) => {
  try {
    const payload = req.body;
    const title = cleanTitle(payload.title);
    if (!title || !payload.questions || !payload.questions.length) {
      return res.status(400).json({ success: false, message: "Test title and questions are required" });
    }
    if (!isQuestionList(payload.questions)) {
      return res.status(400).json({ success: false, message: "Questions must be a list, and none of them can be empty" });
    }

    const { courseId, error } = courseForMaterial(req.authUser, payload.courseId);
    if (error) return res.status(400).json({ success: false, message: error });

    const maxWarnings = Number(payload.maxWarnings ?? DEFAULT_MAX_WARNINGS);
    if (!isValidMaxWarnings(maxWarnings)) {
      return res.status(400).json({ success: false, message: `Warnings allowed must be a whole number from 1 to ${HIGHEST_MAX_WARNINGS}.` });
    }

    // A reused id would hide one test behind the other
    const testId = payload.id && !db.getMockTestById(payload.id) ? payload.id : `test_${Date.now()}`;
    const testCode = payload.testCode || `GPA-TEST-${String((db.getMockTests()?.length || 0) + 1).padStart(3, '0')}`;
    const wantedSlug = String(payload.slug || title).toLowerCase().replace(/[^a-z0-9]+/g, '-');
    let slug = wantedSlug;
    for (let n = 2; db.getMockTestById(slug); n++) slug = `${wantedSlug}-${n}`;
    const holdResults = payload.holdResults !== undefined ? Boolean(payload.holdResults) : true;
    const resultsReleased = payload.resultsReleased !== undefined 
      ? Boolean(payload.resultsReleased) 
      : !holdResults;
    const staffUser = db.getUserById(req.authUser?.id) || db.getUserByEmail(req.authUser?.email);

    const newTest = {
      id: testId,
      testCode,
      slug,
      title,
      stream: payload.stream || payload.subject || "General",
      subject: payload.subject || "General",
      duration: parseInt(payload.duration) || 120,
      totalMarks: payload.totalMarks || payload.questions.reduce((sum, q) => sum + (q.marks || 1), 0),
      totalQuestions: payload.questions.length,
      summary: payload.summary || "Faculty constructed mock test paper.",
      instructions: Array.isArray(payload.instructions) && payload.instructions.length
        ? payload.instructions
        : [
            `Duration: ${payload.duration || 120} minutes.`,
            "CBT Proctored exam room. Maintain tab focus.",
            "Marks will be calculated with standard negative marking."
          ],
      sections: payload.sections || [
        { id: "sec_1", name: payload.subject || "General", questionsCount: payload.questions.length }
      ],
      questions: payload.questions,
      batch: payload.batch || "All Students",
      courseId,
      createdBy: req.authUser.id,
      createdByName: staffUser?.name || req.authUser?.email || "Faculty Member",
      createdByEmail: staffUser?.email || req.authUser?.email || "",
      submissions: 0,
      avgScore: "Pending",
      violationsDetected: 0,
      publishedAt: new Date().toISOString(),

      // Proctoring & Scheduling Configuration
      startTime: payload.startTime || null,
      endTime: payload.endTime || null,
      proctored: payload.proctored !== undefined ? Boolean(payload.proctored) : true,
      shuffleQuestions: Boolean(payload.shuffleQuestions ?? false),
      shuffleOptions: Boolean(payload.shuffleOptions ?? false),
      holdResults,
      resultsReleased,
      maxAttempts: payload.maxAttempts !== undefined ? Number(payload.maxAttempts) : 1,
      maxWarnings
    };

    const saved = db.addMockTest(newTest);
    return res.status(201).json({
      success: true,
      message: "Mock test paper published successfully",
      data: saved
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * PUT /api/mock-tests/:id
 * Changes a published test. Releasing results stays with release-results, which has its own permission.
 */
export const updateMockTest = (req, res) => {
  try {
    const test = db.getMockTestById(req.params.id);
    if (!test) return res.status(404).json({ success: false, message: 'Mock test not found' });
    if (refusedAsOther(req, res, test)) return undefined;

    const { courseId: wanted, ...sent } = req.body || {};
    let { courseId } = test;
    if (wanted !== undefined && (wanted || null) !== (courseId || null)) {
      const checked = courseForMaterial(req.authUser, wanted);
      if (checked.error) return res.status(400).json({ success: false, message: checked.error });
      courseId = checked.courseId;
    }

    const { test: saved, regraded, status, error } = editTest(test, sent);
    if (error) return res.status(status).json({ success: false, message: error });
    const data = courseId === test.courseId ? saved : db.updateMockTest(test.id, { courseId });

    recordAuditLog({
      action: 'MOCK_TEST_EDITED',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: test.id,
      details: `${data.title} edited by ${req.authUser.email || 'staff'}${regraded ? `, ${regraded} saved scores changed` : ''}`,
    });
    return res.json({ success: true, message: 'Test updated', data: { ...data, regraded } });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * PATCH /api/mock-tests/:id/release-results
 * Toggles test.resultsReleased = true (or payload.released), returns updated test
 */
export const toggleResultsRelease = (req, res) => {
  try {
    const { id } = req.params;
    const { released } = req.body || {};
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: "Mock test not found" });
    }

    if (refusedAsOther(req, res, test)) return undefined;
    // Enforce Admin permission gate for Teachers
    if (req.authUser?.role !== 'admin') {
      const { teacherCanReleaseResults } = db.getExamSettings();
      if (!teacherCanReleaseResults) {
        return res.status(403).json({
          success: false,
          message: "Admin approval required: Faculty result release permission is currently disabled by Admin.",
        });
      }
    }

    // Toggle if released is not specified, or use explicitly provided boolean
    const newReleasedStatus = typeof released === 'boolean'
      ? released
      : (test.resultsReleased === undefined ? true : !test.resultsReleased);

    // Read before the update, which changes the same test object
    const wasReleased = test.resultsReleased === true;
    const updated = db.updateMockTest(test.id, {
      resultsReleased: newReleasedStatus,
      holdResults: !newReleasedStatus,
      resultsReleasedAt: newReleasedStatus ? new Date().toISOString() : null,
      resultsReleasedBy: req.authUser?.name || req.authUser?.email || 'Admin/Faculty',
    });

    recordAuditLog({
      action: newReleasedStatus ? 'MOCK_TEST_RESULTS_RELEASED' : 'MOCK_TEST_RESULTS_HELD',
      actorId: req.authUser?.id || 'system',
      actorRole: req.authUser?.role || 'admin',
      targetId: test.id,
      details: `${test.title} results ${newReleasedStatus ? 'released' : 'held'} by ${req.authUser?.email || 'staff'}`,
    });

    if (newReleasedStatus && !wasReleased) announceResults(updated, req.authUser);

    return res.json({
      success: true,
      message: `Results ${newReleasedStatus ? 'released' : 'held'} successfully`,
      data: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * GET /api/mock-tests/:id/participants
 * Returns participants telemetry:
 * studentId, rollNo, name, email, branch, marks, totalMarks, warnings, takeovers, longAbsences, leftToGrade, submittedAt, answers
 */
export const getTestParticipants = (req, res) => {
  try {
    const { id } = req.params;
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: "Mock test not found" });
    }

    if (refusedAsOther(req, res, test)) return undefined;
    const attempts = db.getAttemptsByTest(test.id);
    const telemetry = attempts.map(formatParticipantTelemetry);

    return res.json({
      success: true,
      count: telemetry.length,
      data: telemetry
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteTestAttempt = (req, res) => {
  try {
    const { attemptId } = req.params;
    const deleted = db.deleteAttemptById(attemptId);
    if (!deleted) {
      return res.status(404).json({ success: false, message: "Test attempt / result not found" });
    }
    recordAuditLog({
      action: 'MOCK_TEST_RESULT_DELETED',
      actorId: req.authUser?.id || 'admin',
      actorRole: req.authUser?.role || 'admin',
      targetId: attemptId,
      details: `Deleted result for ${deleted.candidateEmail || deleted.studentId} on test ${deleted.testId}`,
    });
    return res.json({
      success: true,
      message: "Student test result deleted successfully",
      data: deleted,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getStudentHistory = (req, res) => {
  try {
    const { studentId } = req.params;
    const isStaff = isStaffUser(req.authUser);
    const ownIds = [req.authUser.id, req.authUser.email].map((v) => String(v || '').toLowerCase());
    if (!isStaff && !ownIds.includes(String(studentId).toLowerCase())) {
      return res.status(403).json({ success: false, message: 'You can only view your own test history.' });
    }
    const history = db.getAttempts(studentId).filter((a) => !isStaff || canManageMaterial(req.authUser, db.getMockTestById(a.testId))).map((a) => {
      const test = db.getMockTestById(a.testId);
      const isReleased = test?.resultsReleased === true;
      if (!isReleased && !isStaff) {
        return {
          id: a.id,
          testId: a.testId,
          testTitle: a.testTitle || test?.title,
          totalMarks: a.totalMarks,
          totalQuestions: a.totalQuestions,
          answeredCount: a.answeredCount,
          timeSpent: a.timeSpent,
          violations: a.violations ?? a.warnings ?? 0,
          submittedAt: a.submittedAt,
          resultsReleased: false,
          pendingRelease: true,
        };
      }
      return {
        ...a,
        resultsReleased: isReleased,
        pendingRelease: !isReleased,
      };
    });
    return res.json({ success: true, count: history.length, data: history });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
