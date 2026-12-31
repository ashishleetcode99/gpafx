"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import FormattedText from "@/components/FormattedText";
import { getTestById } from "@/utils/content-store";
import { useAuth } from "@/context/AuthContext";
import { fetchMockTestById, fetchMockTestResult } from "@/api/apiClient";
import {
  CheckCircle,
  XCircle,
  ShieldCheck,
  ShieldAlert,
  ArrowLeft,
  RotateCcw,
  Sparkles,
  Trophy,
  Target,
  Clock,
  BookOpen,
  ArrowRight,
  BarChart2,
  Share2,
  Lock,
  RefreshCw,
} from "lucide-react";

export default function ResultPage({ params }) {
  const resolvedParams = params ?? null;
  const id = resolvedParams?.id;
  const { user } = useAuth();
  const [test, setTest] = useState(() => getTestById(id) || null);
  const [resultData, setResultData] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchMockTestById(id).then((remoteTest) => {
      if (active && remoteTest && remoteTest.questions?.length) {
        setTest(remoteTest);
      }
    });

    const loadResult = async () => {
      const serverResult = await fetchMockTestResult(id, user?.email || user?.id);
      if (active && serverResult) {
        setResultData(serverResult);
        try { localStorage.setItem(`gpa_test_result_${id}`, JSON.stringify(serverResult)); } catch {}
        return;
      }
      try {
        const stored = localStorage.getItem(`gpa_test_result_${id}`);
        if (active && stored) {
          setResultData(JSON.parse(stored));
          return;
        }
      } catch {}
    };
    loadResult().finally(() => { if (active) setLoaded(true); });
    return () => { active = false; };
  }, [id, user?.email, user?.id]);

  if (!resultData || !test) {
    return (
      <main className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-6 text-center">
        {loaded ? (
          <div className="max-w-md">
            <h1 className="text-2xl font-black">No result for this test yet</h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Take the test and submit it, and your score will show up here. If you have already submitted it, check your connection and reload this page.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link href={`/mock-tests/${id}/take`} className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition">
                Open this test
              </Link>
              <Link href="/mock-tests" className="px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                All mock tests
              </Link>
            </div>
          </div>
        ) : (
          <p role="status" className="text-sm font-semibold text-slate-600 dark:text-slate-400">Loading your result...</p>
        )}
      </main>
    );
  }

  // The bundled offline copy has no answers; only the API can supply them
  const hasAnswerKey = test.questions.some((q) => (q.correctAnswer ?? q.correct ?? q.blankAnswer) !== undefined);
  const totalAttempted = (resultData.correctCount || 0) + (resultData.wrongCount || 0);
  const accuracy = Math.round(((resultData.correctCount || 0) / Math.max(1, totalAttempted)) * 100);
  const rawScore = resultData.totalScore !== undefined ? resultData.totalScore : resultData.score;
  const scoreNum = parseFloat(rawScore) || 0;
  const percentage = Math.round((scoreNum / (test.totalMarks || 100)) * 100);

  // Approximate percentile estimation based on score percentage
  const percentile = Math.min(99.4, Math.max(45.0, (percentage * 0.85 + 15.0).toFixed(1)));

  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
  };

  const isStaff = user?.role === "teacher" || user?.role === "admin";
  const isHeldPendingRelease = !isStaff && (resultData.resultsReleased === false || resultData.pendingRelease === true);

  const lateNotice = resultData.lateSubmission && (
    <p role="status" className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs font-semibold text-amber-900 dark:text-amber-200">
      This test was submitted after time ran out, so only the answers saved before the deadline were counted.
    </p>
  );

  if (isHeldPendingRelease) {
    return (
      <div className="min-h-screen bg-[#fbf8f3] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-xl w-full rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-7 sm:p-10 shadow-xl text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <Lock size={28} />
          </div>
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold uppercase tracking-wider mb-3">
              <CheckCircle size={13} /> Attempt Submitted &amp; Recorded in Database
            </span>
            <h1 className="text-2xl font-black text-[#07162c] dark:text-white">{test.title}</h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Your exam answers have been sent to your Faculty and Admin Examination Cell. Your net score, section-wise marks, and step-by-step solution keys will be unlocked once the result is released.
            </p>
          </div>

          {lateNotice && <div className="mb-4">{lateNotice}</div>}

          <div className="grid grid-cols-3 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs">
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px]">Attempted</p>
              <p className="mt-1 font-black text-slate-900 dark:text-white">{resultData.answeredCount ?? 0} / {resultData.totalQuestions || test.questions.length}</p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px]">Time Taken</p>
              <p className="mt-1 font-black text-slate-900 dark:text-white">{formatDuration(resultData.timeSpent || 0)}</p>
            </div>
            <div>
              <p className="text-slate-500 dark:text-slate-400 font-bold uppercase text-[11px]">Proctor Status</p>
              <p className="mt-1 font-black text-emerald-600">{(resultData.violations || 0) === 0 ? "Clean" : `${resultData.violations} Warnings`}</p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 pt-2">
            <button
              type="button"
              onClick={async () => {
                const refreshed = await fetchMockTestResult(id, user?.email || user?.id);
                if (refreshed) {
                  setResultData(refreshed);
                  try { localStorage.setItem(`gpa_test_result_${id}`, JSON.stringify(refreshed)); } catch {}
                }
              }}
              className="w-full sm:flex-1 py-3 rounded-xl bg-[#072167] hover:bg-[#0b2e8a] text-white font-bold text-xs flex items-center justify-center gap-2 transition"
            >
              <RefreshCw size={14} /> Check Release Status
            </button>
            <Link
              href="/dashboard/student?tab=tests"
              className="w-full sm:flex-1 py-3 rounded-xl border border-slate-300 dark:border-slate-700 font-bold text-xs text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <ArrowLeft size={14} /> Student Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans pb-24 transition-colors">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-slate-950 via-[#071630] to-slate-950 text-white py-12 px-4 sm:px-6 border-b border-slate-800">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold uppercase tracking-wider mb-3 border border-emerald-500/30">
              <CheckCircle size={14} /> Exam Paper Submitted & Graded
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-white">{test.title}</h1>
            <p className="text-slate-300 text-xs sm:text-sm mt-1.5 font-medium">
              Comprehensive Performance Analytics, Percentile Rank & Faculty Solution Keys
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!test.removedForWarnings && !(test.maxAttempts > 0 && test.attemptsUsed >= test.maxAttempts) && (
              <Link
                href={`/mock-tests/${test.id}/take`}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition border border-white/20 flex items-center gap-1.5"
              >
                <RotateCcw size={14} /> Retake Test
              </Link>
            )}
            <Link
              href="/dashboard/student?tab=tests"
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition shadow-lg shadow-slate-900/15 flex items-center gap-1.5"
            >
              <ArrowLeft size={14} /> Back to Student Dashboard
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8">
        {/* Scorecard KPI Cards */}
        {lateNotice && <div className="mb-4">{lateNotice}</div>}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Card 1: Total Score */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Total Net Score</span>
            <div className="my-3 text-3xl sm:text-4xl font-black text-red-600 dark:text-red-500">
              {scoreNum} <span className="text-xs text-slate-500 dark:text-slate-400 font-bold">/ {test.totalMarks}</span>
            </div>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-600 dark:text-emerald-400">
                {scoreNum >= (test.totalMarks * 0.35) ? "Passed Benchmark" : "Needs Revision"}
              </span>
              <span className="text-slate-500 dark:text-slate-400 font-mono">{percentage}%</span>
            </div>
          </div>

          {/* Card 2: Accuracy & Counts */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Accuracy Rate</span>
            <div className="my-3 text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">{accuracy}%</div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span className="text-emerald-600 font-bold">{resultData.correctCount || 0} Correct</span>
              <span className="text-red-500 font-bold">{resultData.wrongCount || 0} Wrong</span>
            </div>
          </div>

          {/* Card 3: Time Spent */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Time Spent</span>
            <div className="my-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {formatDuration(resultData.timeSpent || 0)}
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Allocated: {test.duration || 120} Minutes
            </span>
          </div>

          {/* Card 4: Proctor Integrity */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Proctor Integrity</span>
            <div className="my-3 text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
              {(resultData.violations || 0) === 0 ? (
                <>
                  <ShieldCheck size={26} className="text-emerald-500" />
                  <span>100% Clean</span>
                </>
              ) : (
                <span className="text-red-600 text-lg flex items-center gap-1.5">
                  <ShieldAlert size={22} />
                  {resultData.violations} Warnings
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {resultData.violationTerminated ? "Session Terminated" : "Supervised CBT Attempt"}
            </span>
          </div>
        </div>

        {/* Talent Index & Percentile Highlight Strip */}
        <div className="rounded-3xl bg-gradient-to-r from-red-600 to-rose-700 text-white p-6 sm:p-8 mb-10 shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-xs font-black uppercase tracking-wider">
              <Trophy size={14} className="text-amber-300" /> All-India Percentile Estimate
            </div>
            <h3 className="text-2xl sm:text-3xl font-black">Top {percentile}th Percentile Aspirant</h3>
            <p className="text-xs sm:text-sm text-red-100 font-medium max-w-xl">
              Your performance score has been indexed into your personal GPA Talent Index score. Keep practicing daily to achieve the Gold Tier.
            </p>
          </div>

          <Link
            href="/dashboard/student?tab=performance"
            className="px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-100 text-red-600 font-black text-xs transition shadow-lg shrink-0 flex items-center gap-2"
          >
            <span>View Talent Index</span> <ArrowRight size={14} />
          </Link>
        </div>

        {/* Section-Wise Score Breakdown (if available) */}
        {Array.isArray(resultData.sectionResults) && resultData.sectionResults.length > 0 && (
          <div className="mb-10 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm overflow-x-auto">
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mb-4">
              Section-Wise Performance Summary
            </h2>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold uppercase">
                <tr>
                  <th className="px-4 py-2.5 rounded-l-xl">Section</th>
                  <th className="px-3 py-2.5 text-center">Questions</th>
                  <th className="px-3 py-2.5 text-center">Answered</th>
                  <th className="px-3 py-2.5 text-center text-emerald-600">Correct</th>
                  <th className="px-3 py-2.5 text-center text-red-600">Wrong</th>
                  <th className="px-4 py-2.5 text-right rounded-r-xl">Net Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {resultData.sectionResults.map((sec) => (
                  <tr key={sec.sectionId}>
                    <td className="px-4 py-3 font-bold text-slate-800 dark:text-slate-200">{sec.sectionName}</td>
                    <td className="px-3 py-3 text-center font-mono">{sec.total}</td>
                    <td className="px-3 py-3 text-center font-mono">{sec.answered}</td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-emerald-600">{sec.correct}</td>
                    <td className="px-3 py-3 text-center font-mono font-bold text-red-600">{sec.wrong}</td>
                    <td className="px-4 py-3 text-right font-mono font-black text-slate-900 dark:text-white">{sec.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Detailed Question Review & Step-by-Step Solutions */}
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-10 shadow-xl shadow-slate-200/50 dark:shadow-black/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-100 dark:border-slate-800 mb-8 gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                Question-by-Question Solution Analysis
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium mt-1">
                Verify each question against official answers, your selections, and faculty step-by-step shortcuts.
              </p>
            </div>
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Total {test.questions.length} Questions Reviewed
            </div>
          </div>

          {!hasAnswerKey && (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              The official answers could not be loaded. Refresh the page to try again.
            </p>
          )}
          <div className="space-y-8">
            {hasAnswerKey && test.questions.map((q, idx) => {
              const selected = resultData.selectedAnswers?.[idx];
              const isUnattempted = selected === undefined || selected === "";
              const qOptions = Array.isArray(q.options) && q.options.length > 0
                ? q.options
                : [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean);
              const correctIdx = q.correctAnswer !== undefined ? q.correctAnswer : q.correct;
              let isCorrect = false;

              if (!isUnattempted) {
                if (typeof selected === "number") {
                  isCorrect = selected === correctIdx;
                } else if (typeof selected === "string" && q.blankAnswer) {
                  isCorrect = selected.trim().toLowerCase() === q.blankAnswer.toLowerCase();
                }
              }

              return (
                <div
                  key={q.id || idx}
                  className="p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col gap-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Question {idx + 1} • {q.sectionName || q.section || test.subject}
                    </span>
                    {isUnattempted ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        Unattempted (0.0)
                      </span>
                    ) : isCorrect ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center gap-1 border border-emerald-200 dark:border-emerald-500/30">
                        <CheckCircle size={13} /> Correct (+{q.marks || 1})
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 flex items-center gap-1 border border-red-200 dark:border-red-500/30">
                        <XCircle size={13} /> Incorrect (-{q.negativeMarks ?? 0.25})
                      </span>
                    )}
                  </div>

                  {/* Question Text */}
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed">
                    <FormattedText text={q.question || q.text} />
                  </h3>

                  {q.imageUrl && (
                    <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-md">
                      <img src={q.imageUrl} alt={`Question ${idx + 1} diagram`} className="max-h-56 w-auto rounded-lg object-contain" />
                    </div>
                  )}

                  {/* Options Grid */}
                  {qOptions && qOptions.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                      {qOptions.map((opt, optIdx) => {
                        const isOptionCorrect = optIdx === correctIdx;
                        const isUserChoice = selected === optIdx;

                        let style = "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300";
                        if (isOptionCorrect) {
                          style = "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-bold ring-1 ring-emerald-500";
                        } else if (isUserChoice && !isCorrect) {
                          style = "border-red-500 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-300 font-bold ring-1 ring-red-500";
                        }

                        return (
                          <div key={optIdx} className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 ${style}`}>
                            <span>{opt}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isOptionCorrect && (
                                <span className="px-2 py-0.5 rounded text-[11px] uppercase font-black bg-emerald-600 text-white">
                                  Correct Key
                                </span>
                              )}
                              {isUserChoice && !isCorrect && (
                                <span className="px-2 py-0.5 rounded text-[11px] uppercase font-black bg-red-600 text-white">
                                  Your Choice
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold">
                      Your answer: <span className="font-bold">{selected || "None"}</span> • Correct answer:{" "}
                      <span className="font-bold text-emerald-600 dark:text-emerald-400">{q.blankAnswer}</span>
                    </div>
                  )}

                  {/* Faculty Explanation */}
                  {q.explanation && (
                    <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs space-y-1">
                      <p className="font-bold text-amber-900 dark:text-amber-400 flex items-center gap-1.5">
                        <BookOpen size={14} /> Faculty Explanation & Mathematical Logic:
                      </p>
                      <p className="text-amber-800 dark:text-amber-200 leading-relaxed font-medium">
                        {q.explanation}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </main>
  );
}
