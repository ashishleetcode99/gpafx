import { db } from '../data/dbStore.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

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

    // Security check: if taking the test, strip out correctAnswer and explanation
    if (mode === 'take') {
      const sanitizedQuestions = (test.questions || []).map(q => {
        const { correctAnswer, explanation, ...rest } = q;
        return rest;
      });
      return res.json({
        success: true,
        data: {
          ...test,
          questions: sanitizedQuestions
        }
      });
    }

    return res.json({ success: true, data: test });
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
      data: session,
      serverTime: new Date().toISOString(),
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
    const studentId = req.authUser?.email || req.authUser?.id || req.body?.studentId;
    if (!studentId) {
      return res.status(400).json({ success: false, message: 'Student identity is required' });
    }
    const {
      selectedAnswers = {},
      questionStatus = {},
      currentQuestionIndex = 0,
      currentSection = null,
      remainingSeconds = null,
      violationsCount = 0,
      startedAt = null,
    } = req.body || {};

    const saved = db.upsertExamSession({
      testId: test.id,
      studentId,
      selectedAnswers,
      questionStatus,
      currentQuestionIndex: Number(currentQuestionIndex) || 0,
      currentSection,
      remainingSeconds: typeof remainingSeconds === 'number' ? Math.max(0, remainingSeconds) : null,
      violationsCount: Number(violationsCount) || 0,
      startedAt: startedAt || new Date().toISOString(),
      status: 'IN_PROGRESS',
    });

    return res.json({
      success: true,
      data: saved,
      syncedAt: saved.lastSyncedAt,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const submitMockTest = (req, res) => {
  try {
    const { id } = req.params;
    const {
      studentId: bodyStudentId,
      selectedAnswers = {},
      questionStatus = {},
      timeSpent = 0,
      violationsCount = 0,
      violationTerminated = false,
      longAbsences = 0
    } = req.body;

    const studentId = req.authUser?.email || req.authUser?.id || bodyStudentId || "student@gpaacademy.in";
    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: "Mock test not found" });
    }

    // Server-side TCS iON objective & section-wise evaluation
    let correctCount = 0;
    let wrongCount = 0;
    let rawScore = 0;
    const questions = test.questions || [];
    const defaultPosMarks = test.totalMarks && questions.length ? test.totalMarks / questions.length : 1.0;
    const sectionBuckets = {};

    questions.forEach((q, idx) => {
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
      const posMarks = typeof q.marks === 'number' ? q.marks : defaultPosMarks;
      const negMarks = typeof q.negativeMarks === 'number' ? q.negativeMarks : posMarks * 0.25;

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
    const totalMarks = test.totalMarks || (questions.length * defaultPosMarks) || 100;
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    const user = db.getUserById(studentId) || db.getUserByEmail(studentId);

    const resultData = {
      id: `attempt_${Date.now()}`,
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
      timeSpent,
      violations: violationsCount,
      warnings: violationsCount,
      takeovers: violationTerminated ? 1 : 0,
      longAbsences: Number(longAbsences) || 0,
      leftToGrade: 0,
      terminated: violationTerminated,
      selectedAnswers,
      answers: selectedAnswers,
      questionStatus,
      submittedAt: new Date().toISOString()
    };

    // Record attempt persistently and clear active exam session
    db.recordAttempt(resultData);
    db.clearExamSession(test.id, studentId);
    recordAuditLog({
      action: 'MOCK_TEST_SUBMITTED',
      actorId: user?.id || studentId,
      actorRole: user?.role || 'student',
      targetId: test.id,
      details: `Score ${score}/${totalMarks} (${correctCount}/${questions.length} correct, ${violationsCount} warnings)`,
      status: violationTerminated ? 'terminated' : 'success',
    });

    const isReleased = test.resultsReleased === true;
    const isStaff = req.authUser?.role === 'teacher' || req.authUser?.role === 'admin';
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
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMockTestResult = (req, res) => {
  try {
    const { id } = req.params;
    const studentId = req.query.studentId || req.authUser?.email || req.authUser?.id;
    const attempt = db.getAttemptByTest(id, studentId);
    const test = db.getMockTestById(id);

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
    if (!payload.title || !payload.questions || !payload.questions.length) {
      return res.status(400).json({ success: false, message: "Test title and questions are required" });
    }

    const testId = payload.id || `test_${Date.now()}`;
    const testCode = payload.testCode || `GPA-TEST-${String((db.getMockTests()?.length || 0) + 1).padStart(3, '0')}`;
    const slug = payload.slug || payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const holdResults = payload.holdResults !== undefined ? Boolean(payload.holdResults) : true;
    const resultsReleased = payload.resultsReleased !== undefined 
      ? Boolean(payload.resultsReleased) 
      : !holdResults;
    const staffUser = db.getUserById(req.authUser?.id) || db.getUserByEmail(req.authUser?.email);

    const newTest = {
      id: testId,
      testCode,
      slug,
      title: payload.title,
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
      createdBy: req.authUser?.id || payload.createdBy || "tch_1",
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
      warningAction: payload.warningAction || "Submit automatically after 3 warnings"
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

    if (newReleasedStatus) {
      db.createNotification({
        title: `Exam Results Released: ${test.title}`,
        message: `Your evaluated scorecard, section-wise marks, and official solution keys for "${test.title}" are now live.`,
        category: "exams",
        targetAudience: "students",
        senderRole: req.authUser?.role || "admin",
        senderName: req.authUser?.name || "GPA Examination Cell",
        priority: "high",
        actionUrl: `/mock-tests/${test.id}/result`,
      });
    }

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
    const isStaff = req.authUser?.role === 'teacher' || req.authUser?.role === 'admin';
    const history = db.getAttempts(studentId).map((a) => {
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
