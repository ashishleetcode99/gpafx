"use client";

import { useState, useEffect } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { getPublishedTests } from "@/utils/content-store";
import { fetchMockTests } from "@/api/apiClient";
import { markingLabel } from "@/utils/marking";
import { ShieldCheck, ArrowRight, Play, Clock, Search, Sparkles, Filter, Award, CheckCircle2 } from "lucide-react";
import Link from "next/link";

export default function MockTestsPage() {
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [allTests, setAllTests] = useState([]);

  useEffect(() => {
    let active = true;
    const refreshLocal = () => setAllTests(getPublishedTests());
    refreshLocal();
    fetchMockTests().then((remote) => {
      if (active && Array.isArray(remote) && remote.length > 0) {
        const local = getPublishedTests();
        const byId = new Map();
        remote.forEach((t) => byId.set(t.id, t));
        local.forEach((t) => { if (!byId.has(t.id)) byId.set(t.id, t); });
        setAllTests(Array.from(byId.values()));
      }
    });
    window.addEventListener("gpa-content-updated", refreshLocal);
    return () => {
      active = false;
      window.removeEventListener("gpa-content-updated", refreshLocal);
    };
  }, []);

  const categories = ["All", "UPSC CSAT", "Placement Preparation", "Defence Exams", "Banking Exams"];

  const categoryKeywords = {
    "UPSC CSAT": ["upsc csat", "csat", "upsc"],
    "Placement Preparation": ["placement preparation", "placement"],
    "Defence Exams": ["defence", "nda", "cds", "afcat"],
    "Banking Exams": ["banking", "sbi", "ibps", "rbi"],
  };

  const filteredTests = allTests.filter((test) => {
    const subjectAndTitle = `${test.stream || ""} ${test.category || ""} ${test.subject || ""} ${test.title || ""}`.toLowerCase();
    const matchesCategory =
      selectedCategory === "All" ||
      (categoryKeywords[selectedCategory] || [selectedCategory.toLowerCase()]).some((kw) =>
        subjectAndTitle.includes(kw)
      );

    const matchesSearch =
      (test.title || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (test.summary || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (test.subject || "").toLowerCase().includes(searchQuery.toLowerCase());

    return matchesCategory && matchesSearch;
  });

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />

      <main className="flex-1 pt-28 sm:pt-32 pb-24 px-4 sm:px-6 max-w-7xl mx-auto w-full">
        {/* Header Banner */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-500/10 dark:bg-red-500/20 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-extrabold uppercase tracking-widest">
            <ShieldCheck size={14} /> Proctored CBT Exam Hall
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
            Full-Length CBT Mock Tests
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base font-medium">
            Simulate actual competitive examination halls with active countdown timers, sectional navigation, live webcam focus analysis, negative marking as shown on each test, and instant solution keys.
          </p>
        </div>

        {/* Search & Category Filter Controls */}
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-10">
          <div className="relative w-full md:w-96">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" size={18} />
            <input aria-label="Search mock tests by topic, exam, or keyword"
              type="text"
              placeholder="Search mock tests by topic, exam, or keyword..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-semibold focus:outline-none focus:border-red-500 shadow-xs"
            />
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  selectedCategory === cat
                    ? "bg-red-600 text-white shadow-md shadow-slate-900/15 scale-102"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-red-400"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Mock Test Cards Grid */}
        <h2 className="sr-only">Available mock tests</h2>
        {filteredTests.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredTests.map((test) => (
              <div
                key={test.id}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-md hover:shadow-2xl transition-all duration-300 flex flex-col justify-between group hover:-translate-y-1"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-3 py-1 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-extrabold border border-red-100 dark:border-red-500/20">
                      {test.subject || "Aptitude"}
                    </span>
                    <span className="flex items-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
                      <Clock size={13} className="text-red-500" />
                      {test.duration || 120} Mins
                    </span>
                  </div>

                  <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-snug group-hover:text-red-600 transition-colors">
                    {test.title}
                  </h3>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed font-medium line-clamp-3">
                    {test.summary}
                  </p>

                  {/* Test Metrics */}
                  <div className="grid grid-cols-2 gap-2.5 pt-2 text-xs">
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400 font-medium block">Total Questions</span>
                      <p className="font-extrabold text-slate-900 dark:text-white mt-0.5 text-sm">
                        {test.totalQuestions || test.questions?.length || 10} MCQs
                      </p>
                    </div>
                    <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                      <span className="text-slate-500 dark:text-slate-400 font-medium block">Total Marks</span>
                      <p className="font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 text-sm">
                        {test.totalMarks} Marks
                      </p>
                    </div>
                    {markingLabel(test) && (
                      <div className="col-span-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                        <span className="text-slate-500 dark:text-slate-400 font-medium block">Marking (correct / wrong)</span>
                        <p className="font-extrabold text-slate-900 dark:text-white mt-0.5 text-sm">{markingLabel(test)}</p>
                      </div>
                    )}
                  </div>

                  {/* Highlights tag */}
                  <div className="flex items-center gap-2 pt-1 text-[11px] font-bold text-slate-600 dark:text-slate-400">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                    <span>AI Proctored • Tab Switch Guard • Bilingual</span>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 dark:border-slate-800 mt-6">
                  <Link
                    href={`/mock-tests/${test.id}/take`}
                    className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-xs shadow-md shadow-slate-900/15 hover:scale-[1.02] active:scale-[0.98] transition-all"
                  >
                    <Play size={14} className="fill-white" />
                    <span>Launch Proctored Exam</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8">
            <Award size={48} className="mx-auto text-slate-500 dark:text-slate-400 mb-4" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No mock tests match your search</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Try adjusting your keywords or switch to 'All' category.</p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
