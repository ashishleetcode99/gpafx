"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { mockTestsData } from "@/data/mock-data";
import { getTestById } from "@/utils/content-store";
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
} from "lucide-react";

export default function ResultPage({ params }) {
  const resolvedParams = params ?? null;
  const id = resolvedParams?.id || mockTestsData[0]?.id;
  const test = getTestById(id) || mockTestsData.find((t) => t.id === id) || mockTestsData[0];
  const [resultData, setResultData] = useState(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(`gpa_test_result_${test.id}`);
      if (stored) {
        setResultData(JSON.parse(stored));
      } else {
        // Default score demonstration if directly accessed
        setResultData({
          testTitle: test.title,
          totalQuestions: test.questions.length,
          correctCount: 8,
          wrongCount: 2,
          answeredCount: 10,
          score: 7.5,
          totalScore: 7.5,
          totalMarks: test.totalMarks,
          timeSpent: Math.round((test.duration || 120) * 60 * 0.55),
          violations: 0,
          violationTerminated: false,
          selectedAnswers: { 0: 0, 1: 1, 2: 0, 3: 0, 4: 0, 5: 1, 6: 0, 7: 2, 8: 1, 9: 0 },
        });
      }
    } catch {
      // fallback
    }
  }, [test]);

  if (!resultData) return null;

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

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans pb-24 transition-colors">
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
            <Link
              href={`/mock-tests/${test.id}/take`}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition border border-white/20 flex items-center gap-1.5"
            >
              <RotateCcw size={14} /> Retake Test
            </Link>
            <Link
              href="/dashboard/student?tab=tests"
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs transition shadow-lg shadow-red-600/30 flex items-center gap-1.5"
            >
              <ArrowLeft size={14} /> Back to Student Dashboard
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-8">
        {/* Scorecard KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* Card 1: Total Score */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Net Score</span>
            <div className="my-3 text-3xl sm:text-4xl font-black text-red-600 dark:text-red-500">
              {scoreNum} <span className="text-xs text-slate-400 font-bold">/ {test.totalMarks}</span>
            </div>
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-600 dark:text-emerald-400">
                {scoreNum >= (test.totalMarks * 0.35) ? "Passed Benchmark" : "Needs Revision"}
              </span>
              <span className="text-slate-400 font-mono">{percentage}%</span>
            </div>
          </div>

          {/* Card 2: Accuracy & Counts */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Accuracy Rate</span>
            <div className="my-3 text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">{accuracy}%</div>
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between">
              <span className="text-emerald-600 font-bold">{resultData.correctCount || 0} Correct</span>
              <span className="text-red-500 font-bold">{resultData.wrongCount || 0} Wrong</span>
            </div>
          </div>

          {/* Card 3: Time Spent */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Time Spent</span>
            <div className="my-3 text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
              {formatDuration(resultData.timeSpent || 0)}
            </div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Allocated: {test.duration || 120} Minutes
            </span>
          </div>

          {/* Card 4: Proctor Integrity */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl shadow-slate-200/50 dark:shadow-black/40 flex flex-col justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Proctor Integrity</span>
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
            <div className="text-xs font-bold text-slate-500">
              Total {test.questions.length} Questions Reviewed
            </div>
          </div>

          <div className="space-y-8">
            {test.questions.map((q, idx) => {
              const selected = resultData.selectedAnswers?.[idx];
              const isUnattempted = selected === undefined || selected === "";
              let isCorrect = false;

              if (!isUnattempted) {
                if (typeof selected === "number") {
                  isCorrect = selected === q.correctAnswer;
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
                      Question {idx + 1} • {q.sectionName || test.subject}
                    </span>
                    {isUnattempted ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                        Unattempted (0.0)
                      </span>
                    ) : isCorrect ? (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center gap-1 border border-emerald-200 dark:border-emerald-500/30">
                        <CheckCircle size={13} /> Correct (+1.0)
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full text-xs font-bold bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400 flex items-center gap-1 border border-red-200 dark:border-red-500/30">
                        <XCircle size={13} /> Incorrect (-0.25)
                      </span>
                    )}
                  </div>

                  {/* Question Text */}
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white leading-relaxed">
                    {q.question}
                  </h3>

                  {/* Options Grid */}
                  {q.options && q.options.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                      {q.options.map((opt, optIdx) => {
                        const isOptionCorrect = optIdx === q.correctAnswer;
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
                                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-black bg-emerald-600 text-white">
                                  Correct Key
                                </span>
                              )}
                              {isUserChoice && !isCorrect && (
                                <span className="px-2 py-0.5 rounded text-[10px] uppercase font-black bg-red-600 text-white">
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
                        <Sparkles size={14} /> Faculty Explanation & Mathematical Logic:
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
    </div>
  );
}
