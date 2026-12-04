import { db } from '../data/dbStore.js';

export const formatParticipantTelemetry = (attempt) => {
  const user = db.getUserById(attempt.studentId) || db.getUserByEmail(attempt.studentId);
  const studentName = attempt.candidateName || attempt.name || user?.name || (attempt.studentId?.includes('@') ? attempt.studentId.split('@')[0] : attempt.studentId);
  const studentEmail = attempt.candidateEmail || attempt.email || user?.email || (attempt.studentId?.includes('@') ? attempt.studentId : '');

  const warnings = attempt.warnings !== undefined ? attempt.warnings : (attempt.violations || 0);
  const takeovers = attempt.takeovers !== undefined ? attempt.takeovers : (attempt.terminated ? 1 : 0);
  const longAbsences = attempt.longAbsences !== undefined ? attempt.longAbsences : 0;
  const leftToGrade = attempt.leftToGrade !== undefined ? attempt.leftToGrade : 0;

  return {
    studentId: attempt.studentId,
    rollNo: attempt.rollNo || user?.rollNo || user?.id || (attempt.studentId?.startsWith('std_') ? attempt.studentId : `GPA-${attempt.studentId?.slice(0, 6) || 'STD'}`),
    name: studentName,
    candidateName: studentName,
    email: studentEmail,
    candidateEmail: studentEmail,
    branch: attempt.branch || user?.branch || user?.targetExam || "Aptitude & Reasoning",
    marks: attempt.marks !== undefined ? attempt.marks : (attempt.score || 0),
    score: attempt.score !== undefined ? attempt.score : 0,
    totalMarks: attempt.totalMarks || 100,
    warnings,
    violations: warnings,
    takeovers,
    terminated: attempt.terminated || false,
    longAbsences,
    leftToGrade,
    submittedAt: attempt.submittedAt || new Date().toISOString(),
    answers: attempt.answers || attempt.selectedAnswers || {},
    timeSpent: attempt.timeSpent || 0,
    accuracy: attempt.accuracy || 0,
    testId: attempt.testId,
    testTitle: attempt.testTitle
  };
};

export const getMockTests = (req, res) => {
  try {
    const { category } = req.query;
    let list = db.getMockTests();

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

export const submitMockTest = (req, res) => {
  try {
    const { id } = req.params;
    const {
      studentId = "student@gpaacademy.in",
      selectedAnswers = {},
      timeSpent = 0,
      violationsCount = 0,
      violationTerminated = false,
      longAbsences = 0
    } = req.body;

    const test = db.getMockTestById(id);
    if (!test) {
      return res.status(404).json({ success: false, message: "Mock test not found" });
    }

    // Server-side objective evaluation
    let correctCount = 0;
    let wrongCount = 0;
    const questions = test.questions || [];

    questions.forEach((q, idx) => {
      const studentAnswer = selectedAnswers[idx];
      if (studentAnswer !== undefined && studentAnswer !== null) {
        if (studentAnswer === q.correctAnswer) {
          correctCount++;
        } else {
          wrongCount++;
        }
      }
    });

    const attemptedCount = Object.keys(selectedAnswers).length;
    const unattempted = Math.max(0, questions.length - attemptedCount);
    // Standard competitive exam scoring: +1.0 for correct, -0.25 penalty for wrong
    const rawScore = correctCount * 1.0 - wrongCount * 0.25;
    const score = Math.max(0, parseFloat(rawScore.toFixed(2)));
    const totalMarks = test.totalMarks || (questions.length * 1) || 100;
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
      marks: score,
      totalMarks,
      accuracy,
      percentage,
      timeSpent,
      violations: violationsCount,
      warnings: violationsCount,
      takeovers: violationTerminated ? 1 : 0,
      longAbsences: Number(longAbsences) || 0,
      leftToGrade: 0,
      terminated: violationTerminated,
      selectedAnswers,
      answers: selectedAnswers,
      submittedAt: new Date().toISOString()
    };

    // Record attempt persistently
    db.recordAttempt(resultData);

    return res.status(200).json({
      success: true,
      message: "Test submitted and evaluated successfully",
      data: resultData
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getMockTestResult = (req, res) => {
  try {
    const { id } = req.params;
    const { studentId } = req.query;
    const attempt = db.getAttemptByTest(id, studentId);

    if (!attempt) {
      // If no recorded attempt, return a fallback template
      const test = db.getMockTestById(id);
      if (!test) return res.status(404).json({ success: false, message: "Test not found" });

      return res.json({
        success: true,
        data: {
          testId: test.id,
          testTitle: test.title,
          totalQuestions: test.questions?.length || 10,
          correctCount: 8,
          wrongCount: 2,
          unattempted: 0,
          score: 7.5,
          marks: 7.5,
          totalMarks: test.totalMarks || 100,
          timeSpent: 3840,
          violations: 0,
          warnings: 0,
          takeovers: 0,
          longAbsences: 0,
          leftToGrade: 0,
          terminated: false,
          submittedAt: new Date().toISOString()
        }
      });
    }

    return res.json({ success: true, data: attempt });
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
    const slug = payload.slug || payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const holdResults = Boolean(payload.holdResults ?? false);
    const resultsReleased = payload.resultsReleased !== undefined 
      ? Boolean(payload.resultsReleased) 
      : !holdResults;

    const newTest = {
      id: testId,
      slug,
      title: payload.title,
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
      createdBy: payload.createdBy || "tch_1",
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

    // Toggle if released is not specified, or use explicitly provided boolean
    const newReleasedStatus = typeof released === 'boolean'
      ? released
      : (test.resultsReleased === undefined ? true : !test.resultsReleased);

    const updated = db.updateMockTest(test.id, {
      resultsReleased: newReleasedStatus,
      holdResults: !newReleasedStatus
    });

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

export const getStudentHistory = (req, res) => {
  try {
    const { studentId } = req.params;
    const history = db.getAttempts(studentId);
    return res.json({ success: true, count: history.length, data: history });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
