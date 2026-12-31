"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import AiExamNotice, { ExamWatermark } from "@/components/AiExamNotice";
import FormattedText from "@/components/FormattedText";
import BrandName from "@/components/BrandName";
import {
  CameraPicture,
  CandidatePhoto,
  countStatuses,
  EXAM_STATUSES,
  ExamAlert,
  ExamWindow,
  GeneralInstructions,
  StatusLegend,
  StatusShape,
} from "@/components/ExamScreenParts";
import { EXAM_VIOLATIONS, warningLimit } from "@/utils/examViolations";
import { canUseFullscreen, enterFullscreen, hasSecondScreen, leaveFullscreen, lockKeyboard, useExamGuard } from "@/utils/useExamGuard";
import { CAMERA_MESSAGES, useExamCamera } from "@/utils/useExamCamera";
import { flagViolation, recordAttempt } from "@/utils/content-store";
import { markingLabel } from "@/utils/marking";
import { fetchExamInfo, startExam, fetchExamSessionApi, syncExamSessionApi, submitMockTest } from "@/api/apiClient";
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, FileText, Info, RefreshCw, ShieldAlert, X } from "lucide-react";

const examTime = (value) => {
  // Times without a zone are India time, as the server reads them
  const date = new Date(/(Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : `${value}+05:30`);
  return date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
};

// A browser prompt that is never answered must not hold the student for ever
const within = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

function normalizeQuestions(rawTest) {
  const qs = Array.isArray(rawTest?.questions) ? rawTest.questions : [];
  return qs.map((q, idx) => {
    const options =
      Array.isArray(q.options) && q.options.length > 0
        ? q.options
        : [q.optionA, q.optionB, q.optionC, q.optionD].filter((o) => o !== undefined && o !== "");
    return {
      ...q,
      _idx: idx,
      question: q.question || q.text || `Question ${idx + 1}`,
      options,
      sectionId: q.sectionId || (q.section ? `sec_${String(q.section).toLowerCase().replace(/\s+/g, "_")}` : undefined),
      sectionName: q.sectionName || q.section || rawTest?.subject || "General",
      marks: typeof q.marks === "number" ? q.marks : 1,
      negativeMarks: typeof q.negativeMarks === "number" ? q.negativeMarks : 0.25,
    };
  });
}

function buildSections(rawTest, normalizedQuestions) {
  const rawSections = Array.isArray(rawTest?.sections) && rawTest.sections.length > 0
    ? rawTest.sections
    : [{ id: "sec_general", name: rawTest?.subject || "General", questionsCount: normalizedQuestions.length }];

  // Group questions strictly by matching sectionId/sectionName, or slice sequentially by questionsCount
  let cursor = 0;
  return rawSections.map((sec, sIdx) => {
    let indices = normalizedQuestions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => q.sectionId === sec.id || q.sectionName?.toLowerCase() === sec.name?.toLowerCase())
      .map(({ idx }) => idx);

    if (indices.length === 0 && normalizedQuestions.length > 0) {
      const count = sec.questionsCount || Math.ceil(normalizedQuestions.length / rawSections.length);
      const end = sIdx === rawSections.length - 1 ? normalizedQuestions.length : Math.min(normalizedQuestions.length, cursor + count);
      indices = [];
      for (let i = cursor; i < end; i++) indices.push(i);
      cursor = end;
    }

    return {
      id: sec.id || `sec_${sIdx + 1}`,
      name: sec.name || `Part ${String.fromCharCode(65 + sIdx)}`,
      partLabel: `Part ${String.fromCharCode(65 + sIdx)}`,
      questionsCount: indices.length || sec.questionsCount || rawTest?.totalQuestions || 0,
      questionIndices: indices,
    };
  });
}

export default function TakeTestPage({ params }) {
  const resolvedParams = params ?? null;
  const id = resolvedParams?.id;
  const router = useRouter();
  const { user } = useAuth();

  // The lobby shows only the test's details; the questions arrive when the server starts the attempt
  const [test, setTest] = useState({ id, questions: [] });
  const [loadStatus, setLoadStatus] = useState("loading"); // 'loading' | 'ready' | 'error'
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");

  useEffect(() => {
    let active = true;
    setLoadStatus("loading");
    fetchExamInfo(id)
      .then((remote) => {
        if (!active) return;
        setTest({ ...remote, questions: normalizeQuestions(remote) });
        setLoadStatus("ready");
      })
      .catch((err) => {
        console.error("Could not load the test:", err);
        if (active) setLoadStatus("error");
      });
    return () => {
      active = false;
    };
  }, [id, loadAttempt]);

  const sections = useMemo(() => buildSections(test, test.questions), [test]);

  // Lobby vs Live Exam state
  const [testStarted, setTestStarted] = useState(false);

  // Exam State
  const [timeLeft, setTimeLeft] = useState(0); // set from the server's clock
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [questionStatus, setQuestionStatus] = useState(() => {
    const init = {};
    (test.questions || []).forEach((_, idx) => {
      init[idx] = idx === 0 ? "not_answered" : "not_visited";
    });
    return init;
  });
  const [currentSection, setCurrentSection] = useState(() => sections[0]?.id || "sec_general");
  const [lobbyPage, setLobbyPage] = useState(1); // two instruction pages
  const [agreed, setAgreed] = useState(false);
  const [paletteHidden, setPaletteHidden] = useState(false); // computers only
  const [sectionInfo, setSectionInfo] = useState(null); // { id, left, top } while a section tab is hovered
  const [isPaletteOpenMobile, setIsPaletteOpenMobile] = useState(false);
  const [startedAt, setStartedAt] = useState(null);

  // Restore saved DB/local session if candidate refreshes mid-test
  const [sessionRestored, setSessionRestored] = useState(false);
  const [syncState, setSyncState] = useState("syncing"); // 'syncing' | 'synced' | 'ratelimited' | 'failed'
  const [saveError, setSaveError] = useState(""); // stays until a save works again
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // Language state: 'en' | 'hi'
  const [lang, setLang] = useState("en");

  // Modals: Submit, Question Paper, Instructions
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showQuestionPaperModal, setShowQuestionPaperModal] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);

  // Anti-Cheating & Webcam State
  const { stream: cameraStream, status: cameraStatus, startCamera } = useExamCamera();
  const [warningCount, setWarningCount] = useState(0);
  const [violationLog, setViolationLog] = useState([]); // [{ type, at }]
  const [blockedNotice, setBlockedNotice] = useState(false);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null); // { message, violationTerminated }
  const submittingRef = useRef(false); // blocks a second submit before isSubmitting re-renders
  const terminationTimerRef = useRef(null);
  const blockedTimerRef = useRef(null);

  // Ensure questionStatus covers any dynamically fetched questions without overwriting existing answers
  useEffect(() => {
    setQuestionStatus((prev) => {
      const next = { ...prev };
      let changed = false;
      (test.questions || []).forEach((_, idx) => {
        if (!next[idx]) {
          next[idx] = idx === 0 ? "not_answered" : "not_visited";
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [test.id, test.questions.length]);

  // Check for existing in-progress exam session in DB on mount
  const applySession = (savedSession) => {
    if (savedSession.selectedAnswers && Object.keys(savedSession.selectedAnswers).length > 0) {
      setSelectedAnswers(savedSession.selectedAnswers);
    }
    if (savedSession.questionStatus && Object.keys(savedSession.questionStatus).length > 0) {
      setQuestionStatus(savedSession.questionStatus);
    }
    if (typeof savedSession.currentQuestionIndex === "number") {
      setCurrentQuestionIndex(savedSession.currentQuestionIndex);
    }
    if (savedSession.currentSection) {
      setCurrentSection(savedSession.currentSection);
    }
    if (typeof savedSession.remainingSeconds === "number") {
      setTimeLeft(savedSession.remainingSeconds);
    }
    if (typeof savedSession.violationsCount === "number") {
      setWarningCount(savedSession.violationsCount);
    }
    if (Array.isArray(savedSession.violationLog)) {
      setViolationLog(savedSession.violationLog);
    }
    if (savedSession.startedAt) {
      setStartedAt(savedSession.startedAt);
    }
    setLastSyncedAt(savedSession.lastSyncedAt || null);
  };

  useEffect(() => {
    let active = true;
    fetchExamSessionApi(id).then((savedSession) => {
      if (!active || !savedSession) return;
      applySession(savedSession);
      setSessionRestored(true);
    });
    return () => {
      active = false;
    };
  }, [id]);

  const handleStart = async () => {
    if (!user) {
      router.push("/login");
      return;
    }
    if (starting) return;
    if (isProctored && hasSecondScreen()) {
      setStartError("A second screen is connected. Disconnect it, then start the test.");
      return;
    }
    setStarting(true);
    setStartError("");
    try {
      // Full screen is asked for first, while the click still counts, and before the clock starts
      if (isProctored) {
        if (canUseFullscreen() && !(await within(enterFullscreen(), 5000))) {
          throw new Error("Full screen did not open, so the test was not started. Press the button again, or open this page in Chrome or Edge.");
        }
        await within(lockKeyboard(), 5000);
      }
      const { test: paper, session } = await startExam(id);
      setTest({ ...paper, questions: normalizeQuestions(paper) });
      applySession(session);
      setTestStarted(true);
    } catch (err) {
      leaveFullscreen();
      setStartError(err.message);
    } finally {
      setStarting(false);
    }
  };

  // Latest state ref for debounced / periodic DB sync
  const latestStateRef = useRef({});
  latestStateRef.current = {
    selectedAnswers,
    questionStatus,
    currentQuestionIndex,
    currentSection,
    remainingSeconds: timeLeft,
    violationsCount: warningCount,
    violationLog,
    startedAt,
    lastSyncedAt,
  };

  const triggerDbSync = useCallback(async (overrideState = null) => {
    if (!testStarted || isSubmitting) return;
    setSyncState("syncing");
    const payload = overrideState ? { ...latestStateRef.current, ...overrideState } : latestStateRef.current;
    const res = await syncExamSessionApi(test.id, payload);
    if (res?.ok) {
      setSyncState("synced");
      setSaveError("");
      setLastSyncedAt(res.syncedAt || new Date().toISOString());
    } else if (res?.rateLimited) {
      setSyncState("ratelimited");
    } else {
      setSyncState("failed");
      setSaveError(res.message);
    }
  }, [testStarted, isSubmitting, test.id]);

  // Debounced auto-sync (700ms) whenever answers or status change (respects backend rate limit)
  useEffect(() => {
    if (!testStarted || isSubmitting) return;
    const timer = setTimeout(() => {
      triggerDbSync();
    }, 700);
    return () => clearTimeout(timer);
  }, [testStarted, isSubmitting, selectedAnswers, questionStatus, currentQuestionIndex, currentSection, triggerDbSync]);

  // Periodic 20s heartbeat sync to DB during live exam
  useEffect(() => {
    if (!testStarted || isSubmitting) return;
    const hb = setInterval(() => {
      triggerDbSync();
    }, 20000);
    return () => clearInterval(hb);
  }, [testStarted, isSubmitting, triggerDbSync]);

  // Save as soon as the internet is back
  useEffect(() => {
    if (!testStarted || isSubmitting) return;
    const saveNow = () => triggerDbSync();
    window.addEventListener("online", saveNow);
    return () => window.removeEventListener("online", saveNow);
  }, [testStarted, isSubmitting, triggerDbSync]);

  // Countdown Timer. Measured against the clock, because browsers slow timers in background tabs.
  useEffect(() => {
    if (!testStarted) return;
    const endsAt = Date.now() + latestStateRef.current.remainingSeconds * 1000;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setTimeLeft(left);
      if (left === 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [testStarted]);

  // Runs after the render in which time ran out, so it sends the latest answers
  const timeIsUp = testStarted && timeLeft <= 0;
  useEffect(() => {
    if (timeIsUp) handleSubmitTest(true);
  }, [timeIsUp]);

  // Anti-cheating guard
  const isProctored = test.proctored !== false;
  const maxWarnings = warningLimit(test);
  // First part of the account id: short enough to read, and found inside the full id teachers see
  const rollCode = user?.rollNo || (user?.id || "").replace(/^usr_/, "").split("-")[0];
  const guardActive = testStarted && isProctored && !isSubmitting && !submitError && timeLeft > 0;
  useEffect(() => () => {
    clearTimeout(terminationTimerRef.current);
    clearTimeout(blockedTimerRef.current);
    leaveFullscreen();
  }, []);

  // Permission prompts are answered on the instructions page, because they can take focus from the exam
  const cameraWanted = Boolean(user) && lobbyPage === 2 && !testStarted && loadStatus === "ready" && !test.removedForWarnings;
  useEffect(() => {
    if (!cameraWanted || cameraStatus !== "idle") return;
    startCamera();
    if (isProctored) lockKeyboard();
  }, [cameraWanted]);

  const cameraLost = guardActive && cameraStatus !== "on";
  useEffect(() => {
    if (cameraLost) handleViolation("camera_off");
  }, [cameraLost]);

  /** `times` is more than 1 when a long absence is counted only on the way back. */
  const handleViolation = (type, times = 1) => {
    // Nothing to report once the exam is being submitted, has run out, or is waiting for a retry
    if (submittingRef.current || submitError || timeLeft <= 0 || terminationTimerRef.current) return;
    const added = Math.max(1, Math.min(times, maxWarnings - warningCount));
    const newCount = warningCount + added;
    const newLog = [...violationLog, ...Array.from({ length: added }, () => ({ type, at: new Date().toISOString() }))];
    setWarningCount(newCount);
    setViolationLog(newLog);
    if (user) flagViolation(user.id);
    setWarningMessage(EXAM_VIOLATIONS[type].message);
    setShowWarningModal(true);
    triggerDbSync({ violationsCount: newCount, violationLog: newLog });
    if (newCount >= maxWarnings) endForViolations();
  };

  const endForViolations = () => {
    terminationTimerRef.current = setTimeout(() => {
      handleSubmitTest(false, true);
    }, 2500);
  };

  // Reloading the page does not undo a third warning
  useEffect(() => {
    if (!guardActive || warningCount < maxWarnings || terminationTimerRef.current) return;
    setWarningMessage("This attempt already has the maximum number of warnings.");
    setShowWarningModal(true);
    endForViolations();
  }, [guardActive]);

  const handleBlocked = () => {
    setBlockedNotice(true);
    clearTimeout(blockedTimerRef.current);
    blockedTimerRef.current = setTimeout(() => setBlockedNotice(false), 2500);
  };

  const coverReason = useExamGuard({
    active: guardActive,
    onViolation: handleViolation,
    onBlocked: handleBlocked,
  });

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const currentQ = test.questions[currentQuestionIndex] || test.questions[0];

  // Sync active section tab whenever currentQuestionIndex changes
  useEffect(() => {
    const matchedSec = sections.find((s) => s.questionIndices.includes(currentQuestionIndex));
    if (matchedSec && matchedSec.id !== currentSection) {
      setCurrentSection(matchedSec.id);
    }
  }, [currentQuestionIndex, sections]);

  const handleSelectOption = (optIndex) => {
    setSelectedAnswers((prev) => ({ ...prev, [currentQuestionIndex]: optIndex }));
    setQuestionStatus((prev) => ({
      ...prev,
      [currentQuestionIndex]: prev[currentQuestionIndex] === "marked" || prev[currentQuestionIndex] === "answered_marked"
        ? "answered_marked"
        : "answered",
    }));
  };

  const handleTextAnswerChange = (val) => {
    setSelectedAnswers((prev) => ({ ...prev, [currentQuestionIndex]: val }));
    setQuestionStatus((prev) => ({
      ...prev,
      [currentQuestionIndex]: val && val.trim() !== ""
        ? (prev[currentQuestionIndex] === "marked" || prev[currentQuestionIndex] === "answered_marked" ? "answered_marked" : "answered")
        : "not_answered",
    }));
  };

  const handleSaveAndNext = () => {
    const val = selectedAnswers[currentQuestionIndex];
    const isAnswered = val !== undefined && val !== null && val !== "";
    const newStatus = isAnswered ? "answered" : "not_answered";
    const nextIndex = currentQuestionIndex < test.questions.length - 1 ? currentQuestionIndex + 1 : currentQuestionIndex;

    const updatedStatus = {
      ...questionStatus,
      [currentQuestionIndex]: newStatus,
      ...(nextIndex !== currentQuestionIndex && questionStatus[nextIndex] === "not_visited" ? { [nextIndex]: "not_answered" } : {}),
    };
    setQuestionStatus(updatedStatus);
    if (nextIndex !== currentQuestionIndex) {
      setCurrentQuestionIndex(nextIndex);
    }
    triggerDbSync({ questionStatus: updatedStatus, currentQuestionIndex: nextIndex });
  };

  const handleMarkForReviewAndNext = () => {
    const val = selectedAnswers[currentQuestionIndex];
    const isAnswered = val !== undefined && val !== null && val !== "";
    const newStatus = isAnswered ? "answered_marked" : "marked";
    const nextIndex = currentQuestionIndex < test.questions.length - 1 ? currentQuestionIndex + 1 : currentQuestionIndex;

    const updatedStatus = {
      ...questionStatus,
      [currentQuestionIndex]: newStatus,
      ...(nextIndex !== currentQuestionIndex && questionStatus[nextIndex] === "not_visited" ? { [nextIndex]: "not_answered" } : {}),
    };
    setQuestionStatus(updatedStatus);
    if (nextIndex !== currentQuestionIndex) {
      setCurrentQuestionIndex(nextIndex);
    }
    triggerDbSync({ questionStatus: updatedStatus, currentQuestionIndex: nextIndex });
  };

  const handleClearResponse = () => {
    const updatedAnswers = { ...selectedAnswers };
    delete updatedAnswers[currentQuestionIndex];
    const updatedStatus = { ...questionStatus, [currentQuestionIndex]: "not_answered" };
    setSelectedAnswers(updatedAnswers);
    setQuestionStatus(updatedStatus);
    triggerDbSync({ selectedAnswers: updatedAnswers, questionStatus: updatedStatus });
  };

  const jumpToQuestion = (index) => {
    if (index < 0 || index >= test.questions.length) return;
    setCurrentQuestionIndex(index);
    setIsPaletteOpenMobile(false);
    setQuestionStatus((prev) => {
      if (prev[index] === "not_visited") {
        return { ...prev, [index]: "not_answered" };
      }
      return prev;
    });
  };

  const handleSwitchSection = (secId) => {
    setCurrentSection(secId);
    const sec = sections.find((s) => s.id === secId);
    if (sec && sec.questionIndices.length > 0) {
      jumpToQuestion(sec.questionIndices[0]);
    }
  };

  const handleSubmitTest = async (timeUp = false, violationTerminated = false) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    clearTimeout(terminationTimerRef.current);
    terminationTimerRef.current = null;
    // Timers call this from an older render, so read the current answers from the ref
    const latest = latestStateRef.current;
    setShowSubmitModal(false);
    setSubmitError(null);
    setIsSubmitting(true);

    const timeSpent = Math.max(0, (test.duration || 120) * 60 - latest.remainingSeconds);
    const studentIdentity = user?.email || user?.id || "student@gpaacademy.in";

    try {
      // Await authoritative server-side grading & DB persistence before navigating
      const serverResult = await submitMockTest({
        testId: test.id,
        studentId: studentIdentity,
        selectedAnswers: latest.selectedAnswers,
        questionStatus: latest.questionStatus,
        timeSpent,
        violationsCount: latest.violationsCount,
        violationLog: latest.violationLog,
        violationTerminated,
      });

      if (serverResult) {
        if (user?.id) {
          recordAttempt(user.id, {
            testId: test.id,
            testTitle: test.title,
            score: serverResult.score,
            totalMarks: serverResult.totalMarks,
            date: new Date().toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }),
            violations: latest.violationsCount,
            accuracy: serverResult.accuracy,
            selectedAnswers: latest.selectedAnswers,
          });
        }
      }
    } catch (e) {
      setShowWarningModal(false);
      setSubmitError({ message: e.message, violationTerminated });
      setIsSubmitting(false);
      submittingRef.current = false;
      return;
    }

    router.push(`/mock-tests/${test.id}/result`);
  };

  const activeSectionObj = sections.find((s) => s.id === currentSection) || sections[0];
  const paletteIndices = activeSectionObj?.questionIndices?.length
    ? activeSectionObj.questionIndices
    : test.questions.map((_, i) => i);
  const answeredTotal = Object.values(questionStatus).filter((s) => s === "answered" || s === "answered_marked").length;

  if (loadStatus !== "ready") {
    return (
      <main className="cbt min-h-screen bg-white flex flex-col justify-center items-center gap-4 p-6 text-center">
        {loadStatus === "loading" ? (
          <p role="status" className="text-sm">Loading test...</p>
        ) : (
          <>
            <p role="alert" className="text-sm">This test could not be loaded. Check your connection and try again.</p>
            <button type="button" onClick={() => setLoadAttempt((n) => n + 1)} className="cbt-btn cbt-btn-primary">Try again</button>
            <Link href="/mock-tests" className="text-sm underline">Back to Mock Tests</Link>
          </>
        )}
      </main>
    );
  }

  const totalQuestions = test.totalQuestions || test.questions.length;
  const titleBar = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <img src="/gpa-emblem.png" alt="Gyan Prapti Academy" className="h-6 w-6 shrink-0 rounded-full bg-white object-contain" />
      <h1 className="truncate text-sm font-bold text-[#f7e64c]">{test.title}</h1>
    </div>
  );

  // 1. INSTRUCTIONS (two pages, before the test starts)
  if (!testStarted) {
    return (
      <main className="cbt flex h-dvh flex-col bg-white select-none">
        <header className="flex shrink-0 items-center gap-3 bg-[#363636] px-3 py-2">
          {titleBar}
          <Link href="/mock-tests" className="shrink-0 text-xs text-white underline">Back to Mock Tests</Link>
        </header>

        <div className="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
          <div className="flex min-h-0 flex-1 flex-col md:border-r md:border-[#8a8a8a]">
            <h2 className="shrink-0 bg-[#bfe4f3] px-4 py-2 text-base font-bold text-[#3c4a52]">
              {lobbyPage === 1 ? "Instructions" : "Other Important Instructions"}
            </h2>

            <div key={lobbyPage} className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {sessionRestored && (
                <p className="mb-4 border border-[#9cc7e6] bg-[#eef6fc] px-3 py-2 text-sm">
                  Your exam is still running. {Object.keys(selectedAnswers).length} answers are saved. Time left: <strong>{formatTime(timeLeft)}</strong>. Go to the next page to continue.
                </p>
              )}

              {lobbyPage === 1 ? (
                <GeneralInstructions duration={test.duration || 120} />
              ) : (
                <div className="space-y-4 text-sm leading-relaxed">
                  {user && !test.removedForWarnings && (
                    <section aria-label="Camera check" className="flex max-w-2xl flex-wrap items-center gap-4 border border-[#c3c3c3] p-3">
                      <div className="relative h-24 w-32 shrink-0 bg-[#363636]">
                        <CameraPicture stream={cameraStream} />
                      </div>
                      <div className="min-w-48 flex-1">
                        <h3 className="font-bold">Camera check</h3>
                        <p role="status" className={cameraStatus === "on" ? "text-[#2a7010]" : cameraStatus === "starting" ? "" : "text-[#8f1414]"}>{CAMERA_MESSAGES[cameraStatus]}</p>
                        {!["on", "starting"].includes(cameraStatus) && (
                          <button type="button" onClick={startCamera} className="cbt-btn mt-2">Try the camera again</button>
                        )}
                      </div>
                    </section>
                  )}
                  <h3 className="font-bold underline">Test Details:</h3>
                  <table className="w-full max-w-2xl border-collapse text-left">
                    <thead>
                      <tr className="bg-[#f0f0f0]">
                        <th scope="col" className="border border-[#8a8a8a] px-3 py-1.5">Section</th>
                        <th scope="col" className="border border-[#8a8a8a] px-3 py-1.5">Test</th>
                        <th scope="col" className="border border-[#8a8a8a] px-3 py-1.5 text-center">Questions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {sections.map((sec) => (
                        <tr key={sec.id}>
                          <td className="border border-[#8a8a8a] px-3 py-1.5 whitespace-nowrap">{sec.partLabel}</td>
                          <td className="border border-[#8a8a8a] px-3 py-1.5">{sec.name}</td>
                          <td className="border border-[#8a8a8a] px-3 py-1.5 text-center">{sec.questionsCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <ol className="list-decimal space-y-3 pl-5">
                    <li>The test has <strong>{totalQuestions} questions</strong> for <strong>{test.totalMarks} marks</strong>. Time: <strong>{test.duration || 120} minutes</strong>.</li>
                    {test.marking?.length === 1 ? (
                      <li>Marking: <strong>{markingLabel(test)}</strong> for each correct / wrong answer. It is also shown above each question.</li>
                    ) : (
                      <li>The marks for a correct answer and the negative marks are shown above each question.</li>
                    )}
                    {test.startTime && <li>The test opens at {examTime(test.startTime)}.</li>}
                    {test.endTime && <li>The test closes at {examTime(test.endTime)}.</li>}
                    {test.maxAttempts > 0 && test.maxAttempts < 999 && (
                      <li>Attempts used: {test.attemptsUsed || 0} of {test.maxAttempts}.</li>
                    )}
                    {isProctored ? (
                      <>
                        <li>
                          {canUseFullscreen()
                            ? "The test opens in full screen. Leaving full screen, minimizing, reloading or switching tabs or apps gives a warning."
                            : "This device has no full screen mode. Minimizing, reloading or switching tabs gives a warning."}
                        </li>
                        <li>While you stay away, one more warning is added every 20 seconds.</li>
                        <li>Your camera must stay on and uncovered. Only one screen may be connected.</li>
                        <li>Screenshot keys, printing, saving the page and developer tools also give a warning. Copy, paste and right-click are off.</li>
                        <li><strong>The test is submitted by itself at warning {maxWarnings}.</strong></li>
                      </>
                    ) : (
                      <li>Full screen is not required for this test.</li>
                    )}
                  </ol>
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-[#c3c3c3] px-4 py-3 sm:px-6">
              {(startError || test.removedForWarnings) && (
                <p role="alert" className="mb-3 border border-[#d9a0a0] bg-[#fdf0f0] px-3 py-2 text-sm text-[#8f1414]">
                  {startError || "Your last attempt was submitted because you reached the warning limit. You cannot take this test again. If this was a mistake, contact the academy."}
                </p>
              )}
              {lobbyPage === 1 ? (
                <div className="flex justify-end">
                  <button type="button" onClick={() => setLobbyPage(2)} className="cbt-btn">Next &gt;</button>
                </div>
              ) : (
                <>
                  {user && !test.removedForWarnings && (
                    <label className="mb-3 flex cursor-pointer items-start gap-2 text-sm">
                      <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>I have read and understood the instructions. I agree to follow the rules of this examination.</span>
                    </label>
                  )}
                  <div className="flex items-center justify-between gap-3">
                    <button type="button" onClick={() => setLobbyPage(1)} className="cbt-btn">&lt; Previous</button>
                    <button type="button" onClick={handleStart} disabled={starting || (Boolean(user) && (!agreed || test.removedForWarnings || (isProctored && cameraStatus !== "on")))} className="cbt-btn cbt-btn-primary">
                      {!user ? "Sign in to take this test" : starting ? "Please wait..." : sessionRestored ? "Continue the test" : "I am ready to begin"}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 border-b border-[#c3c3c3] px-4 py-2 md:w-56 md:flex-col md:border-b-0 md:py-6 md:text-center">
            <div className="flex h-12 w-12 items-center justify-center overflow-hidden border border-[#c3c3c3] bg-[#f4f8fa] md:h-28 md:w-28">
              <CandidatePhoto user={user} />
            </div>
            <div className="min-w-0 text-sm">
              <p className="font-bold break-words text-[#2f5f86]">{user?.name || "Not signed in"}</p>
              {user && <p className="text-xs break-words">Roll No: {rollCode}</p>}
            </div>
          </div>
        </div>
      </main>
    );
  }

  const hasHindi = (q) => Boolean(q.questionHi || q.optionsHi?.length);
  const textOf = (q) => (lang === "hi" && q.questionHi ? q.questionHi : q.question);
  const qOptions = (lang === "hi" && currentQ.optionsHi?.length) ? currentQ.optionsHi : currentQ.options;
  const isTyped = currentQ.questionType === "BLANKS" && !qOptions?.length;
  const infoSection = sections.find((s) => s.id === sectionInfo?.id);
  const syncLabel = { syncing: "Saving...", ratelimited: "Waiting to save", failed: "Not saved" }[syncState] || "Saved";
  const showSectionInfo = (id) => (e) => {
    const box = e.currentTarget.getBoundingClientRect();
    setSectionInfo({ id, left: Math.max(8, Math.min(box.left, window.innerWidth - 272)), top: box.bottom + 6 });
  };

  // 2. EXAM SCREEN
  return (
    <main className="cbt print:hidden flex h-dvh flex-col overflow-hidden bg-white select-none">
      <header className="flex shrink-0 items-center gap-3 bg-[#363636] px-3 py-1.5 text-white">
        {titleBar}
        <button type="button" onClick={() => setShowQuestionPaperModal(true)} aria-label="Question Paper" className="flex min-h-8 shrink-0 items-center gap-1.5 text-xs hover:underline">
          <FileText size={16} className="text-[#8fd16a]" aria-hidden="true" /> <span className="hidden sm:inline">Question Paper</span>
        </button>
        <button type="button" onClick={() => setShowInstructionsModal(true)} aria-label="View Instructions" className="flex min-h-8 shrink-0 items-center gap-1.5 text-xs hover:underline">
          <Info size={16} className="text-[#7cc4f0]" aria-hidden="true" /> <span className="hidden sm:inline">View Instructions</span>
        </button>
      </header>

      <div className="relative flex min-h-0 flex-1">
        {/* Left: sections, question and buttons */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 bg-[#ececec] px-3 py-1.5 text-xs">
            <span className="hidden truncate bg-[#1a75b5] px-3 py-1.5 font-bold text-white md:block">{test.subject || "Test"}</span>
            <span
              role="status"
              className={`flex items-center gap-1.5 ${syncState === "failed" ? "font-bold text-[#a31515]" : "text-[#444]"}`}
              title={lastSyncedAt ? `Last saved at ${new Date(lastSyncedAt).toLocaleTimeString()}` : undefined}
            >
              {syncState === "synced" ? <CheckCircle2 size={14} className="text-[#2f7d14]" aria-hidden="true" /> : syncState === "syncing" ? <RefreshCw size={14} aria-hidden="true" /> : <AlertTriangle size={14} aria-hidden="true" />}
              {syncLabel}
            </span>
            <span className="flex gap-2 md:hidden">
              <button type="button" onClick={() => setIsPaletteOpenMobile(true)} className="min-h-9 border border-[#a9a9a9] bg-white px-3">
                Questions ({answeredTotal}/{test.questions.length})
              </button>
              <button type="button" onClick={() => setShowSubmitModal(true)} className="min-h-9 bg-[#0a6ebd] px-3 text-white">Submit</button>
            </span>
          </div>

          <div className="flex shrink-0 items-center justify-between px-3 py-1.5 text-sm">
            <span>Sections</span>
            <span className={`font-bold ${timeLeft < 300 ? "text-[#c01818]" : ""}`}>Time Left : <span className="tabular-nums">{formatTime(timeLeft)}</span></span>
          </div>

          <div className="no-scrollbar flex shrink-0 overflow-x-auto border-y border-[#c3c3c3]">
            {sections.map((sec) => {
              const isActive = currentSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => handleSwitchSection(sec.id)}
                  onMouseEnter={showSectionInfo(sec.id)}
                  onMouseLeave={() => setSectionInfo(null)}
                  onBlur={() => setSectionInfo(null)}
                  className={`flex min-h-10 shrink-0 items-center gap-1.5 border-r border-[#c3c3c3] px-3 text-sm whitespace-nowrap ${isActive ? "bg-[#3f74b5] font-bold text-white" : "bg-white text-[#1d5c8f] hover:bg-[#eef6fc]"}`}
                >
                  {sec.name} <Info size={14} aria-hidden="true" />
                </button>
              );
            })}
          </div>

          <div key={currentQuestionIndex} className="flex min-h-0 flex-1 flex-col overflow-y-auto">
            {/* Scrolls away on phones, where height is short */}
            <div className="shrink-0 bg-white md:sticky md:top-0 md:z-[5]">
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-[#c3c3c3] px-3 py-1.5 text-xs">
                <span>
                  Marks for correct answer <strong className="text-[#2a7010]">{currentQ.marks || 1}</strong> | Negative Marks <strong className="text-[#b01818]">{currentQ.negativeMarks ?? 0.25}</strong>
                </span>
                {/* Buttons, not a dropdown: an open dropdown can take focus away and set off a warning */}
                <span role="group" aria-label="Question language" className="flex items-center">
                  <span className="mr-2">View in :</span>
                  {[["en", "English"], ["hi", "हिन्दी"]].map(([code, label]) => (
                    <button
                      key={code}
                      type="button"
                      lang={code}
                      aria-pressed={lang === code}
                      onClick={() => setLang(code)}
                      className={`-ml-px min-h-7 border border-[#a9a9a9] px-2.5 ${lang === code ? "bg-[#3f74b5] font-bold text-white" : "bg-white"}`}
                    >
                      {label}
                    </button>
                  ))}
                </span>
              </div>

              <h2 className="shrink-0 border-b border-[#c3c3c3] px-3 py-2 text-base font-bold">Question No. {currentQuestionIndex + 1}</h2>
            </div>
            <div className="relative shrink-0 grow px-3 py-4 sm:px-5">
              <ExamWatermark name={user?.name || "Student"} roll={rollCode} />
              <div className="relative max-w-4xl">
                {lang === "hi" && !hasHindi(currentQ) && (
                  <p className="mb-3 text-xs text-[#555]">यह प्रश्न केवल अंग्रेज़ी में उपलब्ध है।</p>
                )}
                <p id="exam-question" className="text-base leading-7 break-words whitespace-pre-line"><FormattedText text={textOf(currentQ)} /></p>

                {currentQ.imageUrl && (
                  <img src={currentQ.imageUrl} alt={`Diagram for Question ${currentQuestionIndex + 1}`} className="mt-4 max-h-72 w-auto object-contain" />
                )}

                <AiExamNotice />

                {isTyped ? (
                  <div>
                    <label htmlFor="take-test-field-1" className="mb-1.5 block text-sm">Type your answer:</label>
                    <input
                      id="take-test-field-1"
                      type="text"
                      autoComplete="off"
                      value={selectedAnswers[currentQuestionIndex] ?? ""}
                      onChange={(e) => handleTextAnswerChange(e.target.value)}
                      className="h-11 w-full max-w-xs border border-[#8a8a8a] bg-white px-3 text-base"
                    />
                  </div>
                ) : (
                  <div role="radiogroup" aria-labelledby="exam-question">
                    {qOptions?.map((option, optIdx) => (
                      <label key={optIdx} className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-base leading-7">
                        <input
                          type="radio"
                          name={`question-${currentQuestionIndex}`}
                          checked={selectedAnswers[currentQuestionIndex] === optIdx}
                          onChange={() => handleSelectOption(optIdx)}
                          className="mt-1.5 h-4 w-4 shrink-0 accent-[#0a6ebd]"
                        />
                        <span className="min-w-0 break-words">{option}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t border-[#c3c3c3] bg-white px-3 py-2.5">
            {saveError && (
              <p role="alert" className="mb-2 border border-[#d9a0a0] bg-[#fdf0f0] px-3 py-2 text-xs text-[#8f1414]">
                Latest answers not saved. {saveError} Keep this page open.
              </p>
            )}
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <button type="button" onClick={handleMarkForReviewAndNext} className="cbt-btn max-sm:px-1">Mark for Review &amp; Next</button>
              <button type="button" onClick={handleClearResponse} className="cbt-btn">Clear Response</button>
              <button
                type="button"
                onClick={() => jumpToQuestion(currentQuestionIndex - 1)}
                disabled={currentQuestionIndex === 0}
                className="cbt-btn sm:ml-auto"
              >
                Previous
              </button>
              <button type="button" onClick={handleSaveAndNext} className="cbt-btn cbt-btn-primary sm:px-6">Save &amp; Next</button>
            </div>
          </div>
        </div>

        {isPaletteOpenMobile && <div className="fixed inset-0 z-30 bg-black/50 md:hidden" onClick={() => setIsPaletteOpenMobile(false)} />}

        {/* Right: candidate and question palette */}
        <div
          className={`w-[272px] shrink-0 flex-col border-l border-[#363636] bg-white ${isPaletteOpenMobile ? "flex max-md:fixed max-md:inset-y-0 max-md:right-0 max-md:z-40" : "max-md:hidden"} ${paletteHidden ? "md:hidden" : "md:flex"}`}
        >
          <button type="button" onClick={() => setIsPaletteOpenMobile(false)} className="flex min-h-11 shrink-0 items-center justify-between bg-[#363636] px-3 text-sm text-white md:hidden">
            Close <X size={18} aria-hidden="true" />
          </button>

          <div className="flex shrink-0 items-center gap-3 p-2.5">
            <div className="relative flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden border border-[#c3c3c3] bg-[#f4f8fa]">
              <CandidatePhoto user={user} />
              <CameraPicture stream={cameraStream} />
            </div>
            <div className="min-w-0 text-xs leading-snug">
              <p className="text-sm font-bold break-words">{user?.name || "Student"}</p>
              <p className="break-words">Roll No: {rollCode}</p>
              <p className={`mt-1 ${cameraStatus === "on" ? "text-[#2a7010]" : "text-[#b01818]"}`}>{cameraStatus === "on" ? "Camera on" : "Camera off"}</p>
              {warningCount > 0 && <p className="font-bold text-[#b01818]">Warnings: {warningCount} / {maxWarnings}</p>}
            </div>
          </div>

          <div className="shrink-0 border-t border-[#363636] p-2.5">
            <StatusLegend counts={countStatuses(paletteIndices, questionStatus)} />
          </div>

          <p className="shrink-0 bg-[#3f74b5] px-3 py-1.5 text-sm font-bold text-white">{activeSectionObj?.name}</p>
          <div className="min-h-24 flex-1 overflow-y-auto bg-[#e5f4fc] p-2.5">
            <p className="mb-2 text-xs font-bold">Choose a Question</p>
            <div className="grid grid-cols-5 gap-1.5">
              {paletteIndices.map((idx) => {
                const status = questionStatus[idx] || "not_visited";
                const isCurrent = currentQuestionIndex === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToQuestion(idx)}
                    aria-current={isCurrent ? "true" : undefined}
                    aria-label={`Question ${idx + 1}: ${EXAM_STATUSES.find((s) => s.id === status)?.label}`}
                    className={`flex h-11 items-center justify-center border-2 ${isCurrent ? "border-[#0a6ebd] bg-white" : "border-transparent hover:border-[#9cc7e6]"}`}
                  >
                    <StatusShape status={status}>{idx + 1}</StatusShape>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="shrink-0 bg-[#e5f4fc] px-2.5 pb-2.5 text-center">
            <button type="button" onClick={() => setShowSubmitModal(true)} className="cbt-btn cbt-btn-primary w-32">Submit</button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPaletteHidden(!paletteHidden)}
          aria-label={paletteHidden ? "Show question palette" : "Hide question palette"}
          className={`absolute top-1/2 z-10 hidden h-12 w-4 -translate-y-1/2 items-center justify-center bg-black text-white md:flex ${paletteHidden ? "right-0" : "right-[272px]"}`}
        >
          {paletteHidden ? <ChevronLeft size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
        </button>
      </div>

      <footer className="hidden shrink-0 border-t border-[#c3c3c3] bg-[#ececec] py-1 text-center text-xs font-bold md:block"><BrandName /></footer>

      {infoSection && (
        <div className="pointer-events-none fixed z-20 w-64 border border-[#8a8a8a] bg-white p-3 shadow-lg max-md:hidden" style={{ left: sectionInfo.left, top: sectionInfo.top }}>
          <p className="mb-2 text-xs font-bold">{infoSection.name}</p>
          <StatusLegend counts={countStatuses(infoSection.questionIndices, questionStatus)} />
        </div>
      )}

      {showQuestionPaperModal && (
        <ExamWindow title="Question Paper" onClose={() => setShowQuestionPaperModal(false)}>
          <ol className="space-y-4 text-sm">
            {test.questions.map((q, idx) => (
              <li key={idx} className="border-b border-[#d5d5d5] pb-4 last:border-b-0">
                {test.questions[idx - 1]?.sectionName !== q.sectionName && (
                  <h3 className="mb-3 bg-[#3f74b5] px-3 py-1.5 font-bold text-white">{q.sectionName}</h3>
                )}
                <div className="flex items-baseline gap-2">
                  <strong className="shrink-0">Q.{idx + 1}</strong>
                  <p className="min-w-0 flex-1 leading-6 break-words whitespace-pre-line"><FormattedText text={textOf(q)} /></p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowQuestionPaperModal(false);
                      jumpToQuestion(idx);
                    }}
                    className="shrink-0 px-1 text-[#0a5f9e] underline"
                  >
                    Open
                  </button>
                </div>
                <AiExamNotice compact />
              </li>
            ))}
          </ol>
        </ExamWindow>
      )}

      {showInstructionsModal && (
        <ExamWindow title="Instructions" onClose={() => setShowInstructionsModal(false)}>
          <GeneralInstructions duration={test.duration || 120} />
          <p className="mt-4 text-sm leading-relaxed">
            <strong>Exam rules: </strong>
            {isProctored ? `Stay in full screen. Keep the camera on and uncovered. Leaving full screen, reloading, switching tabs or apps, screenshot keys, printing and developer tools each give a warning. Warning ${maxWarnings} submits the exam.` : "Full screen is not required for this test."}
          </p>
        </ExamWindow>
      )}

      {showSubmitModal && (
        <ExamWindow title="Exam Summary" onClose={() => setShowSubmitModal(false)}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-center text-xs">
              <thead>
                <tr className="bg-[#e5f4fc]">
                  {["Section Name", "No. of Questions", "Answered", "Not Answered", "Marked for Review", "Answered & Marked for Review (will be considered for evaluation)", "Not Visited"].map((name) => (
                    <th key={name} scope="col" className="border border-[#a9a9a9] px-2 py-2 font-bold">{name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sections.map((sec) => {
                  const counts = countStatuses(sec.questionIndices, questionStatus);
                  return (
                    <tr key={sec.id}>
                      <td className="border border-[#a9a9a9] px-2 py-2 text-left font-bold">{sec.name}</td>
                      <td className="border border-[#a9a9a9] px-2 py-2">{sec.questionsCount}</td>
                      <td className="border border-[#a9a9a9] px-2 py-2">{counts.answered}</td>
                      <td className="border border-[#a9a9a9] px-2 py-2">{counts.not_answered}</td>
                      <td className="border border-[#a9a9a9] px-2 py-2">{counts.marked}</td>
                      <td className="border border-[#a9a9a9] px-2 py-2">{counts.answered_marked}</td>
                      <td className="border border-[#a9a9a9] px-2 py-2">{counts.not_visited}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-5 text-center text-sm">
            <p>Time Left : <strong className="tabular-nums">{formatTime(timeLeft)}</strong></p>
            <p className="mt-2">Are you sure you want to submit the exam? You cannot change your answers after this.</p>
            <div className="mt-4 flex justify-center gap-3">
              <button type="button" disabled={isSubmitting} onClick={() => handleSubmitTest(false)} className="cbt-btn w-28">
                {isSubmitting ? "Submitting..." : "Yes"}
              </button>
              <button type="button" onClick={() => setShowSubmitModal(false)} className="cbt-btn cbt-btn-primary w-28">No</button>
            </div>
          </div>
        </ExamWindow>
      )}

      {blockedNotice && (
        <div role="status" className="fixed bottom-28 left-1/2 z-50 -translate-x-1/2 bg-[#222] px-4 py-3 text-center text-sm text-white shadow-lg">
          This action is turned off during the exam.
        </div>
      )}

      {/* Hides the questions while the student is outside the exam window. Stays before the two alerts below, so they show on top. */}
      {(coverReason || cameraLost) && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-[#363636] p-6 text-center text-white">
          <ShieldAlert size={36} className="text-[#f7e64c]" aria-hidden="true" />
          <p className="text-lg font-bold">Questions are hidden</p>
          <p className="max-w-sm text-sm">
            {coverReason === "left_fullscreen"
              ? "Go back to full screen to continue."
              : coverReason === "second_screen"
                ? "Disconnect the second screen to continue."
                : coverReason
                  ? "Click here to come back to the exam."
                  : CAMERA_MESSAGES[cameraStatus]}{" "}
            Your time is still running.
          </p>
          {coverReason === "left_fullscreen" && (
            <button type="button" onClick={enterFullscreen} className="cbt-btn cbt-btn-primary">Return to full screen</button>
          )}
          {!coverReason && !["starting", "covered"].includes(cameraStatus) && (
            <button type="button" onClick={startCamera} className="cbt-btn cbt-btn-primary">Turn the camera on</button>
          )}
        </div>
      )}

      {submitError && (
        <ExamAlert title="Your test was not submitted">
          <p>{submitError.message} Your answers are still on this page, so keep it open.</p>
          <button type="button" onClick={() => handleSubmitTest(false, submitError.violationTerminated)} className="cbt-btn cbt-btn-primary mt-4">Submit again</button>
        </ExamAlert>
      )}

      {showWarningModal && (
        <ExamAlert title="Warning">
          <p>{warningMessage}</p>
          <p className="mt-3 font-bold text-[#a31515]">Warning {warningCount} of {maxWarnings}. The exam is submitted at warning {maxWarnings}.</p>
          {warningCount < maxWarnings ? (
            <button
              type="button"
              onClick={() => {
                setShowWarningModal(false);
                if (coverReason === "left_fullscreen") enterFullscreen();
              }}
              className="cbt-btn cbt-btn-primary mt-4"
            >
              I understand, return to exam
            </button>
          ) : (
            <p className="mt-3 text-[#a31515]">You have reached the last warning. Your exam is being submitted...</p>
          )}
        </ExamAlert>
      )}
    </main>
  );
}
