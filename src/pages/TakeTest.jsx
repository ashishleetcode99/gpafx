"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { mockTestsData } from "@/data/mock-data";
import { useAuth } from "@/context/AuthContext";
import { flagViolation, getTestById, recordAttempt } from "@/utils/content-store";
import { fetchMockTestById, fetchExamSessionApi, syncExamSessionApi, submitMockTest } from "@/api/apiClient";
import {
  Clock,
  ShieldAlert,
  Camera,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  ArrowLeft,
  ShieldCheck,
  Award,
  BookOpen,
  X,
  Menu,
  Languages,
  Send,
  FileText,
  Info,
  CloudCheck,
  RefreshCw,
} from "lucide-react";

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
      questionsCount: indices.length,
      questionIndices: indices,
    };
  });
}

export default function TakeTestPage({ params }) {
  const resolvedParams = params ?? null;
  const id = resolvedParams?.id || mockTestsData[0]?.id;
  const router = useRouter();
  const { user } = useAuth();

  // Stable test object loaded once per `id` (prevents re-render state wipe bug)
  const [test, setTest] = useState(() => {
    const local = getTestById(id) || mockTestsData.find((t) => t.id === id) || mockTestsData[0];
    return {
      ...local,
      questions: normalizeQuestions(local),
    };
  });

  useEffect(() => {
    let active = true;
    fetchMockTestById(id, "take").then((remote) => {
      if (active && remote && remote.questions?.length) {
        setTest((prev) => ({
          ...prev,
          ...remote,
          questions: normalizeQuestions(remote),
        }));
      }
    });
    return () => {
      active = false;
    };
  }, [id]);

  const sections = useMemo(() => buildSections(test, test.questions), [test]);

  // Lobby vs Live Exam state
  const [testStarted, setTestStarted] = useState(false);

  // Exam State
  const [timeLeft, setTimeLeft] = useState((test.duration || 120) * 60);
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
  const [paletteScope, setPaletteScope] = useState("section"); // 'section' | 'all'
  const [isPaletteOpenMobile, setIsPaletteOpenMobile] = useState(false);
  const [startedAt, setStartedAt] = useState(null);

  // Restore saved DB/local session if candidate refreshes mid-test
  const [sessionRestored, setSessionRestored] = useState(false);
  const [syncState, setSyncState] = useState("idle"); // 'idle' | 'syncing' | 'synced' | 'ratelimited'
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // Language state: 'en' | 'hi'
  const [lang, setLang] = useState("en");

  // Modals: Submit, Question Paper, Instructions
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showQuestionPaperModal, setShowQuestionPaperModal] = useState(false);
  const [showInstructionsModal, setShowInstructionsModal] = useState(false);

  // Anti-Cheating & Webcam State
  const [cameraStream, setCameraStream] = useState(null);
  const [cameraError, setCameraError] = useState(false);
  const [warningCount, setWarningCount] = useState(0);
  const [showWarningModal, setShowWarningModal] = useState(false);
  const [warningMessage, setWarningMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const videoRef = useRef(null);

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
  useEffect(() => {
    let active = true;
    fetchExamSessionApi(id).then((savedSession) => {
      if (!active || !savedSession) return;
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
      if (typeof savedSession.remainingSeconds === "number" && savedSession.remainingSeconds > 0) {
        setTimeLeft(savedSession.remainingSeconds);
      }
      if (typeof savedSession.violationsCount === "number") {
        setWarningCount(savedSession.violationsCount);
      }
      if (savedSession.startedAt) {
        setStartedAt(savedSession.startedAt);
      }
      setSessionRestored(true);
      setLastSyncedAt(savedSession.lastSyncedAt || null);
    });
    return () => {
      active = false;
    };
  }, [id]);

  // Latest state ref for debounced / periodic DB sync
  const latestStateRef = useRef({});
  latestStateRef.current = {
    selectedAnswers,
    questionStatus,
    currentQuestionIndex,
    currentSection,
    remainingSeconds: timeLeft,
    violationsCount: warningCount,
    startedAt,
  };

  const triggerDbSync = useCallback(async (overrideState = null) => {
    if (!testStarted || isSubmitting) return;
    setSyncState("syncing");
    const payload = overrideState ? { ...latestStateRef.current, ...overrideState } : latestStateRef.current;
    const res = await syncExamSessionApi(test.id, payload);
    if (res?.ok) {
      setSyncState("synced");
      setLastSyncedAt(res.syncedAt || new Date().toISOString());
    } else if (res?.rateLimited) {
      setSyncState("ratelimited");
    } else {
      setSyncState("idle");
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

  // Request Webcam Feed once test starts
  useEffect(() => {
    if (!testStarted) return;
    let streamRef = null;

    async function setupCamera() {
      try {
        if (typeof navigator !== "undefined" && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 320 }, height: { ideal: 240 } },
            audio: false,
          });
          streamRef = stream;
          setCameraStream(stream);
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
        } else {
          setCameraError(true);
        }
      } catch {
        setCameraError(true);
      }
    }
    setupCamera();

    return () => {
      if (streamRef) {
        streamRef.getTracks().forEach((track) => track.stop());
      }
    };
  }, [testStarted]);

  useEffect(() => {
    if (cameraStream && videoRef.current) {
      videoRef.current.srcObject = cameraStream;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraStream, testStarted]);

  // Countdown Timer
  useEffect(() => {
    if (!testStarted) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmitTest(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [testStarted]);

  // Anti-Cheating Visibility Listener (with 5-second grace period on exam start)
  useEffect(() => {
    if (!testStarted) return;
    const graceTimer = setTimeout(() => {
      const handleVisibilityChange = () => {
        if (document.hidden) {
          handleViolation("Window Minimized or Tab Switched! Anti-cheating proctor has detected an off-screen event.");
        }
      };

      document.addEventListener("visibilitychange", handleVisibilityChange);
      return () => {
        document.removeEventListener("visibilitychange", handleVisibilityChange);
      };
    }, 5000);
    return () => clearTimeout(graceTimer);
  }, [testStarted, warningCount]);

  const handleViolation = (msg) => {
    if (isSubmitting) return;
    const newCount = warningCount + 1;
    setWarningCount(newCount);
    if (user) flagViolation(user.id);
    setWarningMessage(msg);
    setShowWarningModal(true);
    triggerDbSync({ violationsCount: newCount });
    if (newCount >= 3) {
      setTimeout(() => {
        handleSubmitTest(false, true);
      }, 2500);
    }
  };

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
    if (isSubmitting) return;
    setShowSubmitModal(false);
    setIsSubmitting(true);

    const timeSpent = Math.max(0, (test.duration || 120) * 60 - timeLeft);
    const studentIdentity = user?.email || user?.id || "student@gpaacademy.in";

    try {
      // Await authoritative server-side grading & DB persistence before navigating
      const serverResult = await submitMockTest({
        testId: test.id,
        studentId: studentIdentity,
        selectedAnswers,
        questionStatus,
        timeSpent,
        violationsCount: warningCount,
        violationTerminated,
      });

      if (serverResult) {
        localStorage.setItem(`gpa_test_result_${test.id}`, JSON.stringify(serverResult));
        if (user?.id) {
          recordAttempt(user.id, {
            testId: test.id,
            testTitle: test.title,
            score: serverResult.score,
            totalMarks: serverResult.totalMarks,
            date: new Date().toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" }),
            violations: warningCount,
            accuracy: serverResult.accuracy,
            selectedAnswers,
          });
        }
      }
    } catch (e) {
      console.warn("Submit sync error:", e);
    }

    router.push(`/mock-tests/${test.id}/result`);
  };

  // Strict TCS iON 5-state counts across overall test
  const answeredOnlyCount = Object.values(questionStatus).filter((s) => s === "answered").length;
  const answeredMarkedCount = Object.values(questionStatus).filter((s) => s === "answered_marked").length;
  const markedOnlyCount = Object.values(questionStatus).filter((s) => s === "marked").length;
  const notAnsweredCount = Object.values(questionStatus).filter((s) => s === "not_answered").length;
  const notVisitedCount = Object.values(questionStatus).filter((s) => s === "not_visited").length;
  const totalEvaluatedAnswered = answeredOnlyCount + answeredMarkedCount;

  const activeSectionObj = sections.find((s) => s.id === currentSection) || sections[0];
  const paletteIndices = paletteScope === "section" && activeSectionObj?.questionIndices?.length
    ? activeSectionObj.questionIndices
    : test.questions.map((_, i) => i);

  // 1. PRE-EXAM LOBBY (Before Starting Test)
  if (!testStarted) {
    return (
      <div className="min-h-screen bg-[#fbf8f3] dark:bg-slate-950 text-slate-900 dark:text-white flex flex-col justify-center items-center p-4 sm:p-6 select-none font-sans">
        <div className="max-w-4xl w-full bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-[28px] p-6 sm:p-10 shadow-xl shadow-slate-900/5 space-y-7">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
            <div>
              <Link href="/mock-tests" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#07162c] dark:text-slate-400 dark:hover:text-white mb-3 transition">
                <ArrowLeft size={14} /> Back to Mock Tests
              </Link>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 dark:bg-red-600/20 text-[#991b1b] dark:text-red-400 text-xs font-bold uppercase tracking-wider mb-2 border border-red-200 dark:border-red-500/30">
                <ShieldCheck size={14} /> TCS iON Standard CBT Environment
              </div>
              <h1 className="text-2xl md:text-3xl font-black text-[#07162c] dark:text-white">{test.title}</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{test.subject} • {sections.length} Parts / Sections • {test.questions.length} Questions</p>
            </div>

            <div className="flex items-center gap-3 self-start md:self-auto">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                <div className="text-xl font-extrabold text-[#991b1b] dark:text-red-500 font-mono">{test.duration || 120} Mins</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Exam Duration</div>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-center">
                <div className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 font-mono">{test.totalMarks}</div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 uppercase font-bold tracking-wider">Total Marks</div>
              </div>
            </div>
          </div>

          {sessionRestored && (
            <div className="p-3.5 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs font-semibold text-blue-800 dark:text-blue-200 flex items-center justify-between gap-2">
              <span>Saved exam session restored from server ({Object.keys(selectedAnswers).length} answers preserved). Click below to resume right where you left off.</span>
              <span className="font-mono font-bold shrink-0">{formatTime(timeLeft)} left</span>
            </div>
          )}

          {/* Sectional Pattern Table (TCS Style) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="bg-slate-100 dark:bg-slate-800/80 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              Examination Paper Structure (Section-Wise Distribution)
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {sections.map((sec) => (
                <div key={sec.id} className="px-4 py-2.5 flex items-center justify-between bg-white dark:bg-slate-900">
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    <span className="text-[#072167] dark:text-blue-400 mr-2">{sec.partLabel}:</span>
                    {sec.name}
                  </span>
                  <span className="font-mono font-bold text-slate-600 dark:text-slate-400">
                    {sec.questionsCount} Questions
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Instructions Box */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-6 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <BookOpen size={16} className="text-[#991b1b] dark:text-red-400" /> Exam Rules & Scheme
              </h4>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> Duration: {test.duration || 120} Minutes (Auto-saved to Database)
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> {test.questions.length} Questions • {test.totalMarks} Total Marks
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> Answered &amp; Marked for Review is evaluated per TCS rules
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> Full 5-State Question Palette &amp; Section Switching
                </li>
              </ul>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
                <Camera size={16} className="text-emerald-600 dark:text-emerald-400" /> AI Proctoring Verification
              </h4>
              <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-2 font-medium">
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> Webcam access active for live proctoring preview
                </li>
                <li className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-amber-500 shrink-0" /> Window minimizing &amp; tab switching triggers warning
                </li>
                <li className="flex items-center gap-2">
                  <AlertTriangle size={14} className="text-red-500 shrink-0" /> 3 Warnings trigger automatic test submission &amp; lock
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 size={14} className="text-emerald-600 shrink-0" /> Rate-limited secure server grading &amp; session sync
                </li>
              </ul>
            </div>
          </div>

          {/* Start Test Action Bar */}
          <div className="pt-4 flex flex-col md:flex-row items-center justify-between gap-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Candidate: <span className="text-slate-900 dark:text-white font-bold">{user?.name || "Student Aspirant"}</span> ({user?.email || "student@gpaacademy.in"})
            </div>

            <button
              type="button"
              onClick={() => {
                if (!startedAt) setStartedAt(new Date().toISOString());
                setTestStarted(true);
              }}
              className="w-full md:w-auto px-8 py-4 rounded-2xl bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-black text-sm shadow-xl shadow-red-900/20 flex items-center justify-center gap-2.5 transition active:scale-95"
            >
              <Award size={18} /> {sessionRestored ? `Resume Proctored Exam (${formatTime(timeLeft)})` : `Enter Proctored Exam Hall (${test.duration || 120} Mins)`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const qText = (lang === "hi" && currentQ.questionHi) ? currentQ.questionHi : currentQ.question;
  const qOptions = (lang === "hi" && currentQ.optionsHi && currentQ.optionsHi.length) ? currentQ.optionsHi : currentQ.options;

  // 2. LIVE PROCTORED EXAM ROOM (TCS iON CBT STANDARD)
  return (
    <div className="flex flex-col min-h-screen md:h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-hidden md:overflow-hidden font-sans select-none transition-colors">
      {/* Top CBT Header */}
      <header className="bg-[#07162c] text-white px-3 sm:px-6 py-2.5 sm:py-3 flex items-center justify-between shadow-md z-20 shrink-0 border-b border-slate-800 gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded bg-[#991b1b] font-extrabold text-[10px] sm:text-xs tracking-wider shrink-0">
            GPA CBT
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-bold text-xs sm:text-sm text-white truncate">{test.title}</h1>
            <p className="text-[10px] sm:text-[11px] text-slate-300 font-medium truncate hidden sm:block">
              Candidate: {user?.name || "Student"} • Roll: GPA-{user?.id || "9283"}
            </p>
          </div>
        </div>

        {/* Sync Status + Question Paper + Instructions + Language + Timer + Submit */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {/* DB Sync Indicator */}
          <div
            className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-semibold text-slate-200"
            title={lastSyncedAt ? `Last saved to database at ${new Date(lastSyncedAt).toLocaleTimeString()}` : "Auto-syncing to server"}
          >
            {syncState === "syncing" ? (
              <>
                <RefreshCw size={12} className="animate-spin text-amber-300" />
                <span>Saving...</span>
              </>
            ) : syncState === "ratelimited" ? (
              <>
                <AlertTriangle size={12} className="text-amber-400" />
                <span>Rate limit wait</span>
              </>
            ) : (
              <>
                <CheckCircle2 size={12} className="text-emerald-400" />
                <span>Saved to DB</span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowQuestionPaperModal(true)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
          >
            <FileText size={13} /> Question Paper
          </button>

          <button
            type="button"
            onClick={() => setShowInstructionsModal(true)}
            className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition"
          >
            <Info size={13} /> Instructions
          </button>

          {/* Language Selector */}
          <button
            type="button"
            onClick={() => setLang(lang === "en" ? "hi" : "en")}
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1 transition"
            title="Toggle English / Hindi"
          >
            <Languages size={13} className="text-amber-400" />
            <span>{lang === "en" ? "EN" : "हिन्दी"}</span>
          </button>

          {/* Countdown Clock */}
          <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 px-2.5 sm:px-3.5 py-1.5 rounded-xl font-mono text-xs sm:text-sm font-bold shadow-inner">
            <Clock size={13} className={timeLeft < 300 ? "text-red-400 animate-pulse" : "text-emerald-400"} />
            <span className={timeLeft < 300 ? "text-red-400" : "text-white"}>{formatTime(timeLeft)}</span>
          </div>

          {/* Submit Action */}
          <button
            type="button"
            onClick={() => setShowSubmitModal(true)}
            className="px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-[#991b1b] hover:bg-[#7f1d1d] font-bold text-xs text-white transition shadow-md shrink-0"
          >
            Submit
          </button>
        </div>
      </header>

      {/* Section Switcher Tabs (TCS iON Parts) & Mobile Palette Button */}
      <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-6 py-2 flex items-center justify-between gap-2 shrink-0 shadow-xs">
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto min-w-0 flex-1 no-scrollbar py-0.5">
          {sections.map((sec) => {
            const secAnswered = sec.questionIndices.filter(
              (idx) => questionStatus[idx] === "answered" || questionStatus[idx] === "answered_marked"
            ).length;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => handleSwitchSection(sec.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                  currentSection === sec.id
                    ? "bg-[#072167] text-white shadow-sm"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                <span>{sec.partLabel}: {sec.name}</span>
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono ${
                  currentSection === sec.id ? "bg-white/20 text-white" : "bg-white dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}>
                  {secAnswered}/{sec.questionsCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile Palette Toggle Button */}
        <button
          type="button"
          onClick={() => setIsPaletteOpenMobile(!isPaletteOpenMobile)}
          className="md:hidden flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shrink-0"
        >
          <Menu size={14} /> <span>Palette ({totalEvaluatedAnswered}/{test.questions.length})</span>
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping"></span>
          <span>AI Proctor Active</span>
        </div>
      </div>

      {/* Main Examination Layout */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left: Question Area */}
        <div className="flex-1 flex flex-col bg-white dark:bg-slate-950 md:border-r border-slate-200 dark:border-slate-800 overflow-y-auto">
          {/* Question Header */}
          <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="px-3 py-1 rounded-lg bg-[#07162c] dark:bg-red-600 text-white text-xs font-bold">
                Question No. {currentQuestionIndex + 1} of {test.questions.length}
              </span>
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {currentQ.sectionName}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs font-bold">
              <span className="text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-200 dark:border-emerald-500/20">
                +{currentQ.marks || 1} Correct
              </span>
              <span className="text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-500/10 px-2.5 py-1 rounded-md border border-red-200 dark:border-red-500/20">
                -{currentQ.negativeMarks ?? 0.25} Negative
              </span>
            </div>
          </div>

          {/* Question Text & Options */}
          <div className="p-5 sm:p-8 flex-1">
            <h3 className="text-base md:text-lg font-bold text-slate-900 dark:text-white leading-relaxed">
              {qText}
            </h3>

            {currentQ.imageUrl && (
              <div className="mt-4 p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 max-w-lg">
                <img
                  src={currentQ.imageUrl}
                  alt={`Diagram for Question ${currentQuestionIndex + 1}`}
                  className="max-h-72 w-auto rounded-xl object-contain mx-auto"
                />
              </div>
            )}

            {/* If questionType is BLANKS with text entry */}
            {currentQ.questionType === "BLANKS" && !qOptions?.length ? (
              <div className="mt-6 max-w-lg space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                  Enter Your Answer:
                </label>
                <input
                  type="text"
                  value={selectedAnswers[currentQuestionIndex] ?? ""}
                  onChange={(e) => handleTextAnswerChange(e.target.value)}
                  placeholder="Type answer here..."
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white font-semibold text-sm focus:outline-none focus:border-[#072167]"
                />
              </div>
            ) : (
              <div className="mt-6 sm:mt-8 space-y-3 max-w-2xl">
                {qOptions?.map((option, optIdx) => {
                  const isSelected = selectedAnswers[currentQuestionIndex] === optIdx;
                  return (
                    <button
                      key={`${currentQuestionIndex}_${optIdx}`}
                      type="button"
                      onClick={() => handleSelectOption(optIdx)}
                      aria-pressed={isSelected}
                      className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-4 cursor-pointer ${
                        isSelected
                          ? "border-[#072167] dark:border-red-500 bg-blue-50/70 dark:bg-red-500/10 text-slate-900 dark:text-white font-bold shadow-sm ring-2 ring-[#072167]/20 dark:ring-red-500/20"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300 font-medium"
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          isSelected ? "border-[#072167] dark:border-red-500 bg-[#072167] dark:bg-red-600 text-white" : "border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                        }`}
                      >
                        {isSelected && <span className="w-2 h-2 rounded-full bg-white"></span>}
                      </div>
                      <span className="text-sm">{option}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Action Buttons (TCS iON Standard) */}
          <div className="p-3.5 sm:p-5 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shrink-0">
            <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2.5 sm:gap-3">
              {/* Left Actions */}
              <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                <button
                  type="button"
                  onClick={handleMarkForReviewAndNext}
                  className="flex-1 sm:flex-initial px-3 sm:px-4 py-2.5 rounded-xl bg-purple-100 dark:bg-purple-500/20 text-purple-800 dark:text-purple-300 hover:bg-purple-200 font-bold text-xs transition border border-purple-200 dark:border-purple-500/30 text-center"
                >
                  Mark for Review &amp; Next
                </button>
                <button
                  type="button"
                  onClick={handleClearResponse}
                  className="flex-1 sm:flex-initial px-3 sm:px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 font-bold text-xs transition border border-slate-200 dark:border-slate-700 text-center"
                >
                  Clear Response
                </button>
              </div>

              {/* Right Actions */}
              <div className="flex items-center gap-2 col-span-2 sm:col-span-1">
                <button
                  type="button"
                  onClick={() => currentQuestionIndex > 0 && jumpToQuestion(currentQuestionIndex - 1)}
                  disabled={currentQuestionIndex === 0}
                  className="flex-1 sm:flex-initial px-3 sm:px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 disabled:opacity-40 text-slate-700 dark:text-slate-300 font-bold text-xs transition border border-slate-200 dark:border-slate-700 flex items-center justify-center gap-1"
                >
                  <ChevronLeft size={16} /> Previous
                </button>
                <button
                  type="button"
                  onClick={handleSaveAndNext}
                  className="flex-2 sm:flex-initial px-4 sm:px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1"
                >
                  Save &amp; Next <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Camera Feed & TCS iON 5-State Question Palette */}
        <div
          className={`w-full md:w-80 lg:w-96 bg-slate-50 dark:bg-slate-900 flex flex-col shrink-0 overflow-y-auto border-l border-slate-200 dark:border-slate-800 ${
            isPaletteOpenMobile ? "fixed inset-0 z-50 p-4 bg-white dark:bg-slate-900" : "hidden md:flex"
          }`}
        >
          {isPaletteOpenMobile && (
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 mb-3 md:hidden">
              <span className="font-extrabold text-sm text-slate-900 dark:text-white">Question Palette</span>
              <button type="button" onClick={() => setIsPaletteOpenMobile(false)} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500">
                <X size={18} />
              </button>
            </div>
          )}

          {/* AI Webcam Proctoring Box */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                <Camera size={14} className="text-emerald-500" />
                <span>Live AI Proctoring</span>
              </div>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Supervised
              </span>
            </div>

            <div className="relative aspect-video rounded-xl bg-slate-900 overflow-hidden border border-slate-200 dark:border-slate-800 shadow-inner flex items-center justify-center">
              <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover mirror" />

              {cameraError && (
                <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center p-3 text-center">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping mb-1"></div>
                  <span className="text-[11px] font-bold text-white">AI Proctor Monitor Active</span>
                  <span className="text-[9px] text-slate-400 mt-0.5">Focus tracking enabled</span>
                </div>
              )}

              <div className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/60 backdrop-blur-xs flex items-center gap-1.5 text-[10px] font-bold text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse"></span> REC
              </div>
            </div>

            {warningCount > 0 && (
              <div className="mt-2 p-2 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-center gap-2 text-red-600 dark:text-red-400 text-xs font-bold">
                <ShieldAlert size={15} />
                <span>Warnings: {warningCount} / 3</span>
              </div>
            )}
          </div>

          {/* TCS iON 5-State Palette Legend */}
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 space-y-2.5">
            <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Question Palette Summary
            </h4>
            <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                  {answeredOnlyCount}
                </span>
                <span className="text-slate-600 dark:text-slate-400">Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-red-500 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                  {notAnsweredCount}
                </span>
                <span className="text-slate-600 dark:text-slate-400">Not Answered</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-400 flex items-center justify-center text-[10px] font-bold border border-slate-300 dark:border-slate-700 shrink-0">
                  {notVisitedCount}
                </span>
                <span className="text-slate-600 dark:text-slate-400">Not Visited</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-purple-600 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                  {markedOnlyCount}
                </span>
                <span className="text-slate-600 dark:text-slate-400">Marked Review</span>
              </div>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold pt-0.5">
              <span className="relative w-5 h-5 rounded-full bg-purple-700 text-white flex items-center justify-center text-[10px] font-bold shrink-0">
                {answeredMarkedCount}
                <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 border border-white"></span>
              </span>
              <span className="text-slate-600 dark:text-slate-400">
                Answered &amp; Marked <span className="text-[10px] text-emerald-600 dark:text-emerald-400">(Evaluated)</span>
              </span>
            </div>
          </div>

          {/* Section / All Question Palette Grid */}
          <div className="p-4 flex-1 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {paletteScope === "section" ? activeSectionObj?.name : "All Sections"}
              </span>
              <div className="inline-flex rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setPaletteScope("section")}
                  className={`px-2 py-0.5 rounded-md transition ${paletteScope === "section" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500"}`}
                >
                  Part
                </button>
                <button
                  type="button"
                  onClick={() => setPaletteScope("all")}
                  className={`px-2 py-0.5 rounded-md transition ${paletteScope === "all" ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs" : "text-slate-500"}`}
                >
                  All
                </button>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {paletteIndices.map((idx) => {
                const status = questionStatus[idx] || "not_visited";
                const isCurrent = currentQuestionIndex === idx;

                let bgClass = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg";
                if (status === "answered") bgClass = "bg-emerald-600 text-white shadow-xs rounded-lg";
                else if (status === "not_answered") bgClass = "bg-red-500 text-white shadow-xs rounded-lg";
                else if (status === "marked") bgClass = "bg-purple-600 text-white shadow-xs rounded-full";
                else if (status === "answered_marked") bgClass = "bg-purple-700 text-white shadow-xs rounded-full relative";

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => jumpToQuestion(idx)}
                    className={`h-9 font-bold text-xs flex items-center justify-center transition-all cursor-pointer ${bgClass} ${
                      isCurrent ? "ring-2 ring-offset-1 ring-[#072167] dark:ring-white scale-105 z-10" : "hover:scale-102"
                    }`}
                  >
                    {idx + 1}
                    {status === "answered_marked" && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-white"></span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Submit inside palette */}
          <div className="p-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowSubmitModal(true)}
              className="w-full py-3 rounded-xl bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-extrabold text-xs transition shadow-md flex items-center justify-center gap-2"
            >
              <Send size={14} /> Submit Final Test
            </button>
          </div>
        </div>
      </div>

      {/* TCS iON Question Paper Modal */}
      {showQuestionPaperModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowQuestionPaperModal(false)}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[82vh] flex flex-col shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-black text-[#07162c] dark:text-white flex items-center gap-2">
                <FileText size={16} className="text-[#991b1b]" /> Complete Question Paper ({activeSectionObj?.name})
              </h3>
              <button type="button" onClick={() => setShowQuestionPaperModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              {test.questions.map((q, idx) => (
                <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#072167] dark:text-blue-400">Q{idx + 1}. ({q.sectionName})</span>
                    <button
                      type="button"
                      onClick={() => {
                        setShowQuestionPaperModal(false);
                        jumpToQuestion(idx);
                      }}
                      className="text-[11px] font-bold text-[#991b1b] hover:underline"
                    >
                      Jump to Question &rarr;
                    </button>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">{q.question}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TCS iON Instructions Modal */}
      {showInstructionsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setShowInstructionsModal(false)}>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="text-base font-black text-[#07162c] dark:text-white flex items-center gap-2">
                <Info size={16} className="text-[#072167]" /> CBT Examination Instructions
              </h3>
              <button type="button" onClick={() => setShowInstructionsModal(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>
            <ul className="text-xs text-slate-600 dark:text-slate-300 space-y-2 leading-relaxed">
              <li>1. Questions marked <strong>Answered</strong> (Green) and <strong>Answered &amp; Marked for Review</strong> (Purple with green dot) are both evaluated.</li>
              <li>2. Questions only <strong>Marked for Review</strong> without saving an option are not evaluated.</li>
              <li>3. Your responses are automatically synced to the GPA exam database every few seconds and upon clicking <strong>Save &amp; Next</strong>.</li>
              <li>4. Tab switching or minimizing the browser triggers an AI proctoring warning (3 warnings auto-submit the exam).</li>
            </ul>
          </div>
        </div>
      )}

      {/* Submit Confirmation Modal (TCS Section-Wise Table) */}
      {showSubmitModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-5">
            <div className="text-center">
              <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-500/20 text-[#991b1b] dark:text-red-400 flex items-center justify-center mx-auto mb-3">
                <Send size={22} />
              </div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">Exam Submission Summary</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Review your section-wise question summary before locking your final submission.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden text-xs">
              <table className="w-full text-left">
                <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                  <tr>
                    <th className="px-3 py-2">Section</th>
                    <th className="px-2 py-2 text-center">Qs</th>
                    <th className="px-2 py-2 text-center text-emerald-600">Ans</th>
                    <th className="px-2 py-2 text-center text-purple-600">Rev</th>
                    <th className="px-2 py-2 text-center text-red-600">Unans</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {sections.map((sec) => {
                    const ans = sec.questionIndices.filter((i) => questionStatus[i] === "answered" || questionStatus[i] === "answered_marked").length;
                    const rev = sec.questionIndices.filter((i) => questionStatus[i] === "marked").length;
                    const unans = sec.questionsCount - ans - rev;
                    return (
                      <tr key={sec.id}>
                        <td className="px-3 py-2 font-bold text-slate-800 dark:text-slate-200">{sec.partLabel}: {sec.name}</td>
                        <td className="px-2 py-2 text-center font-mono">{sec.questionsCount}</td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-emerald-600">{ans}</td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-purple-600">{rev}</td>
                        <td className="px-2 py-2 text-center font-mono font-bold text-red-600">{Math.max(0, unans)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs font-bold">
              <span className="text-slate-500">Remaining Time:</span>
              <span className="font-mono text-slate-900 dark:text-white">{formatTime(timeLeft)}</span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShowSubmitModal(false)}
                className="flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-50 transition"
              >
                Cancel &amp; Resume
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => handleSubmitTest(false)}
                className="flex-1 py-3 rounded-xl bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-bold text-xs transition shadow-lg disabled:opacity-60"
              >
                {isSubmitting ? "Submitting..." : "Yes, Submit Final Test"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Anti-Cheating Warning Modal */}
      {showWarningModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-red-500/50 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-red-600/20 text-red-500 flex items-center justify-center mx-auto border border-red-500/30">
              <ShieldAlert size={32} />
            </div>
            <h3 className="text-lg font-black text-white">Proctoring Security Warning</h3>
            <p className="text-xs text-slate-300 font-medium leading-relaxed">{warningMessage}</p>
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-800 text-red-400 text-xs font-bold">
              Warning {warningCount} of 3 • 3rd Warning terminates examination
            </div>
            {warningCount < 3 ? (
              <button
                type="button"
                onClick={() => setShowWarningModal(false)}
                className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-xs transition shadow-lg shadow-red-600/30"
              >
                I Understand &amp; Return to Exam
              </button>
            ) : (
              <div className="text-xs text-red-400 font-bold animate-pulse">
                Maximum violation limit exceeded. Terminating and submitting attempt...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
