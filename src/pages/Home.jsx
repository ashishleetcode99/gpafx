"use client";

import { useState } from "react";
import Navbar from "@/components/Navbar";
import LazySection from "@/components/LazySection";
import Stats from "@/components/Stats";
import ExamCategories from "@/components/ExamCategories";
import FreeNotes from "@/components/FreeNotes";
import PremiumCourses from "@/components/PremiumCourses";
import Testimonials from "@/components/Testimonials";
import FaqSection from "@/components/FaqSection";
import Footer from "@/components/Footer";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowRight,
  Play,
  Clock,
  FileText,
  ShieldCheck,
  BookOpen,
  ClipboardList,
  BarChart2,
  BarChart3,
  Award,
  X,
  ExternalLink,
  Crown,
  Sparkles,
  Timer,
  Camera,
  LayoutGrid,
  Zap,
  Trophy,
  Shield,
  ChevronDown,
  CheckCircle2,
  Rocket,
  UserPlus,
} from "lucide-react";
import Link from "next/link";
import { GPA_YOUTUBE_CHANNEL } from "@/data/mock-data";

export default function HomePage() {
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [cbtSelectedOption, setCbtSelectedOption] = useState(1);
  const [cbtActiveQuestion, setCbtActiveQuestion] = useState(1);

  // 4 Features directly below hero matching Image 1
  const features = [
    {
      icon: <BookOpen size={24} className="text-rose-500" />,
      iconBg: "bg-rose-50 border-rose-100 dark:bg-rose-950/40 dark:border-rose-900/40",
      title: "Expert Video Lectures",
      desc: "Concepts made simple",
      href: "/courses",
    },
    {
      icon: <FileText size={24} className="text-blue-500" />,
      iconBg: "bg-blue-50 border-blue-100 dark:bg-blue-950/40 dark:border-blue-900/40",
      title: "Study Materials",
      desc: "Exam-focused content",
      href: "/study-materials",
    },
    {
      icon: <ClipboardList size={24} className="text-amber-500" />,
      iconBg: "bg-amber-50 border-amber-100 dark:bg-amber-950/40 dark:border-amber-900/40",
      title: "Real Exam Practice",
      desc: "Mock tests & previous papers",
      href: "/mock-tests",
    },
    {
      icon: <BarChart2 size={24} className="text-emerald-500" />,
      iconBg: "bg-emerald-50 border-emerald-100 dark:bg-emerald-950/40 dark:border-emerald-900/40",
      title: "Instant Results",
      desc: "Track your progress",
      href: "/dashboard/student",
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-[#fbf8f3] dark:bg-slate-950 text-slate-900 dark:text-slate-100 selection:bg-[#b91c1c] selection:text-white overflow-x-hidden transition-colors duration-200 relative">
      {/* Subtle Ambient Background Accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute top-32 -left-24 w-96 h-96 rounded-full bg-[#072167]/5 dark:bg-blue-500/5 blur-3xl" />
        <div className="absolute bottom-20 -right-24 w-96 h-96 rounded-full bg-[#991b1b]/5 dark:bg-red-500/5 blur-3xl" />
      </div>
      <Navbar />

      <main className="flex-1">
        {/* ============================================================== */}
        {/* HERO SECTION (EDITORIAL REFERENCE COMPOSITION) */}
        {/* ============================================================== */}
        <section className="relative pt-24 md:pt-32 pb-16 sm:pb-24 bg-[#fdfcfb] dark:bg-slate-950 transition-colors duration-200 overflow-hidden">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              {/* Left Column: Editorial Serif Headline & CTAs */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 text-center lg:text-left"
              >
                <div className="inline-flex items-center gap-2.5 justify-center lg:justify-start mb-4">
                  <span className="w-7 h-[2px] bg-[#991b1b]" />
                  <span className="text-xs font-bold tracking-wider uppercase text-slate-600 dark:text-slate-300">
                    Your Success, Our Mission
                  </span>
                </div>

                <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[56px] font-normal tracking-tight leading-[1.1] text-[#07162c] dark:text-white mb-5">
                  Prepare with Purpose. <br />
                  Progress with{" "}
                  <span className="relative inline-block text-[#991b1b] dark:text-red-400">
                    Confidence.
                    <svg
                      className="absolute -bottom-1.5 left-0 w-full h-2.5 text-[#991b1b]/70 pointer-events-none"
                      viewBox="0 0 120 12"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M2 8C35 3 85 3 118 9"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                </h1>

                <p className="text-sm sm:text-base lg:text-[17px] text-slate-600 dark:text-slate-300 leading-relaxed max-w-lg mx-auto lg:mx-0 mb-7">
                  Expert guidance, structured courses and real exam practice to help you achieve your career goals with Gyan Prapti Academy.
                </p>

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3.5 mb-7">
                  <Link
                    href="/courses"
                    className="group inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-bold text-sm shadow-lg shadow-red-900/20 transition-all"
                  >
                    <span>Explore Courses</span>
                    <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>

                  <button
                    type="button"
                    onClick={() => setIsVideoModalOpen(true)}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-bold text-sm shadow-xs hover:border-slate-400 transition-all"
                  >
                    <Play size={14} className="fill-[#072167] text-[#072167] dark:fill-white dark:text-white" />
                    <span>Watch Demo</span>
                  </button>
                </div>

                {/* Supporting Benefit Indicators */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck size={14} className="text-[#072167] dark:text-blue-400" />
                    Expert Faculty
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen size={14} className="text-[#072167] dark:text-blue-400" />
                    Comprehensive Study Material
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <BarChart3 size={14} className="text-[#072167] dark:text-blue-400" />
                    Track Your Progress
                  </span>
                </div>
              </motion.div>

              {/* Right Column: Editorial Student Photography with Curved/Diagonal Accent */}
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6 relative"
              >
                <div className="relative rounded-[28px] overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-2xl shadow-slate-900/10 bg-slate-100 dark:bg-slate-900">
                  <img
                    src="/images/hero-campus.png"
                    alt="Students preparing together at Gyan Prapti Academy"
                    className="w-full aspect-[16/10] object-cover"
                  />
                  {/* Subtle Navy & Crimson Corner Accent */}
                  <div className="absolute bottom-0 right-0 w-24 h-24 bg-gradient-to-tl from-[#991b1b]/80 via-[#072167]/60 to-transparent pointer-events-none" />
                </div>

                {/* Top-Right Floating Trust Pill */}
                <div className="hidden sm:inline-flex items-center gap-2 absolute top-4 right-4 px-4 py-2 rounded-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-200 dark:border-slate-700 shadow-md text-xs font-bold text-slate-800 dark:text-slate-100">
                  <Award size={14} className="text-[#991b1b]" />
                  <span>India&apos;s Trusted Learning Platform</span>
                </div>
              </motion.div>
            </div>

            {/* ============================================================== */}
            {/* FLOATING HORIZONTAL FEATURE HIGHLIGHT STRIP */}
            {/* ============================================================== */}
            <div className="mt-10 sm:mt-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-xl shadow-slate-900/5 px-6 py-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                {features.map((feature, idx) => (
                  <Link
                    key={idx}
                    href={feature.href}
                    className="flex items-center gap-3.5 lg:px-5 first:lg:pl-0 last:lg:pr-0 group"
                  >
                    <div className={`w-11 h-11 rounded-xl flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105 ${feature.iconBg}`}>
                      {feature.icon}
                    </div>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-white group-hover:text-[#991b1b] transition-colors">
                        {feature.title}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {feature.desc}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================== */}
        {/* EXPLORE OUR COURSES (REFERENCE COMPOSITION) */}
        {/* ============================================================== */}
        <LazySection minHeight="380px">
          <PremiumCourses />
        </LazySection>

        {/* ============================================================== */}
        {/* THE GPA LEARNING JOURNEY (DARK NAVY EDITORIAL BAND) */}
        {/* ============================================================== */}
        <LazySection minHeight="300px">
          <section className="py-14 sm:py-20 bg-[#07162c] text-white relative overflow-hidden">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
                {/* Left: Serif Heading */}
                <div className="lg:col-span-3 space-y-2 text-center lg:text-left">
                  <div className="inline-flex items-center gap-2 justify-center lg:justify-start">
                    <span className="w-6 h-[2px] bg-[#f87171]" />
                    <span className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-rose-300">
                      THE GPA LEARNING JOURNEY
                    </span>
                  </div>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-white leading-[1.15]">
                    Your Learning Path, Our Guidance
                  </h2>
                </div>

                {/* Center: 4 Connected Steps */}
                <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                  {[
                    { num: "1", title: "Explore Courses", icon: BookOpen },
                    { num: "2", title: "Learn with Experts", icon: Play },
                    { num: "3", title: "Practice with Mock Tests", icon: CheckCircle2 },
                    { num: "4", title: "Track Your Progress", icon: BarChart3 },
                  ].map((step) => {
                    const StepIcon = step.icon;
                    return (
                      <div key={step.num} className="flex flex-col items-center gap-2.5 p-3 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 transition">
                        <div className="w-11 h-11 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white">
                          <StepIcon size={18} />
                        </div>
                        <div className="text-xs font-bold text-slate-100 leading-snug">
                          {step.num}. {step.title}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Right: Editorial Mentorship Photo */}
                <div className="lg:col-span-3">
                  <div className="rounded-2xl overflow-hidden border border-white/15 shadow-xl">
                    <img
                      src="/images/faculty-mentorship.jpg"
                      alt="Faculty mentoring students at Gyan Prapti Academy"
                      className="w-full aspect-[16/10] object-cover"
                      loading="lazy"
                    />
                  </div>
                </div>
              </div>
            </div>
          </section>
        </LazySection>

        {/* ============================================================== */}
        {/* PLATFORM OVERVIEW & LIVE CBT DEMO SECTION */}
        {/* ============================================================== */}
        <LazySection minHeight="240px">
          <Stats />
        </LazySection>

        {/* ============================================================== */}
        {/* REALISTIC CBT EXAM SIMULATOR SECTION (REFERENCE MATCHED) */}
        {/* ============================================================== */}
        <LazySection minHeight="480px">
          <section className="py-16 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#07162c] text-white relative overflow-hidden">
            {/* Subtle Background Classroom Photography */}
            <div className="absolute inset-0 opacity-12 pointer-events-none">
              <img
                src="/images/hero-campus.png"
                alt=""
                className="w-full h-full object-cover"
                loading="lazy"
              />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-[#07162c] via-[#07162c]/92 to-[#07162c]/85 pointer-events-none" />
            {/* Crimson Bottom Accent Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#991b1b] via-[#dc2626] to-[#072167] pointer-events-none" />

            <div className="max-w-7xl mx-auto relative z-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                {/* Left Column: Editorial Serif Heading & Value Props */}
                <div className="lg:col-span-6 space-y-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#991b1b] text-white text-[11px] font-extrabold uppercase tracking-wider shadow-md">
                    <ShieldCheck size={14} />
                    <span>REAL EXAM EXPERIENCE</span>
                  </div>

                  <h2 className="font-editorial text-4xl sm:text-5xl lg:text-[52px] font-normal tracking-tight leading-[1.08] text-white">
                    Practice Like the <br />
                    <span className="text-[#ef4444]">Real</span> Examination.
                  </h2>

                  <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl">
                    Experience structured computer-based practice designed to help you become familiar with examination patterns, manage time effectively and build confidence.
                  </p>

                  {/* 3 Inline Pillars with Vertical Dividers */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-0 sm:divide-x divide-white/15 pt-2">
                    <div className="flex items-center gap-3 sm:pr-4">
                      <Timer size={22} className="text-slate-200 shrink-0" />
                      <span className="text-xs font-bold text-slate-100 leading-snug">
                        Timed Examination Interface
                      </span>
                    </div>
                    <div className="flex items-center gap-3 sm:px-4">
                      <ClipboardList size={22} className="text-slate-200 shrink-0" />
                      <span className="text-xs font-bold text-slate-100 leading-snug">
                        Question Navigation &amp; Tracking
                      </span>
                    </div>
                    <div className="flex items-center gap-3 sm:pl-4">
                      <BarChart3 size={22} className="text-slate-200 shrink-0" />
                      <span className="text-xs font-bold text-slate-100 leading-snug">
                        Performance Review &amp; Results
                      </span>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Link
                      href="/mock-tests"
                      className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#991b1b] hover:bg-[#b91c1c] text-white font-bold text-sm shadow-xl transition-all"
                    >
                      <span>Explore Mock Tests</span>
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>

                {/* Right Column: Realistic Interactive Examination Tablet Card */}
                <div className="lg:col-span-6">
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100">
                    {/* Top Exam Header Bar */}
                    <div className="bg-[#0b1f44] text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <img src="/gpa-logo-clean.png" alt="GPA" className="w-7 h-7 rounded-full bg-white p-0.5 object-contain" />
                        <div className="leading-none">
                          <div className="text-xs font-black tracking-tight">GPA</div>
                          <div className="text-[9px] text-slate-300">Gyan Prapti Academy</div>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-slate-100">UPSC Prelims Mock Test</span>
                      <div className="px-3 py-1 rounded-full bg-[#b91c1c] text-white text-xs font-mono font-bold flex items-center gap-1.5">
                        <Timer size={12} />
                        <span>01:56:24</span>
                      </div>
                    </div>

                    {/* Split Exam Body: Question Area + Question Palette */}
                    <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-5">
                      {/* Question & Options */}
                      <div className="md:col-span-8 flex flex-col justify-between space-y-4">
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800 text-[11px]">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              Question {cbtActiveQuestion} of 100
                            </span>
                            <div className="flex items-center gap-3 font-semibold">
                              <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Answered
                              </span>
                              <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                                <span className="w-2 h-2 rounded-full bg-red-500" /> Not Answered
                              </span>
                              <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400">
                                <span className="w-2 h-2 rounded-full bg-blue-500" /> Review
                              </span>
                            </div>
                          </div>

                          <p className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                            Which of the following is the capital of India?
                          </p>

                          <div className="mt-3 space-y-2 text-xs">
                            {["Mumbai", "New Delhi", "Kolkata", "Chennai"].map((opt, idx) => {
                              const selected = cbtSelectedOption === idx;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setCbtSelectedOption(idx)}
                                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border flex items-center gap-2.5 transition ${
                                    selected
                                      ? "bg-blue-50 dark:bg-blue-950/40 border-blue-500 text-slate-900 dark:text-white font-bold"
                                      : "bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300"
                                  }`}
                                >
                                  <span
                                    className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center shrink-0 ${
                                      selected ? "border-blue-600 bg-blue-600" : "border-slate-400"
                                    }`}
                                  >
                                    {selected && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                                  </span>
                                  <span>{opt}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Bottom Exam Action Bar */}
                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setCbtActiveQuestion((q) => Math.max(1, q - 1))}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold hover:bg-slate-200 transition"
                          >
                            ← Previous
                          </button>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setCbtActiveQuestion((q) => Math.min(20, q + 1))}
                              className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold transition"
                            >
                              Next →
                            </button>
                            <Link
                              href="/mock-tests"
                              className="px-3.5 py-1.5 rounded-lg bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-bold transition"
                            >
                              ✓ Submit Test
                            </Link>
                          </div>
                        </div>
                      </div>

                      {/* Question Palette Sidebar */}
                      <div className="md:col-span-4 border-t md:border-t-0 md:border-l border-slate-100 dark:border-slate-800 pt-3 md:pt-0 md:pl-4">
                        <div className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2.5">
                          Question Palette
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {Array.from({ length: 20 }, (_, i) => i + 1).map((num) => {
                            const isActive = cbtActiveQuestion === num;
                            return (
                              <button
                                key={num}
                                type="button"
                                onClick={() => setCbtActiveQuestion(num)}
                                className={`h-7 rounded-md text-[11px] font-bold transition ${
                                  isActive
                                    ? "bg-blue-600 text-white shadow-xs"
                                    : "bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-blue-400"
                                }`}
                              >
                                {num}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </LazySection>

        {/* Categories Section */}
        <LazySection minHeight="380px">
          <ExamCategories />
        </LazySection>

        {/* Free Video Playlists & Notes Section */}
        <LazySection minHeight="500px">
          <FreeNotes />
        </LazySection>

        {/* Testimonials */}
        <LazySection minHeight="350px">
          <Testimonials />
        </LazySection>

        {/* FAQs */}
        <LazySection minHeight="350px">
          <FaqSection />
        </LazySection>

        {/* Final Call to Action Section (Editorial Split Card) */}
        <LazySection minHeight="320px">
          <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-[#faf7f2] dark:bg-slate-950 transition-colors duration-200">
            <div className="max-w-7xl mx-auto">
              <div className="rounded-[32px] bg-[#07162c] text-white border border-slate-800 overflow-hidden shadow-2xl grid grid-cols-1 lg:grid-cols-12 items-center">
                <div className="lg:col-span-7 p-8 sm:p-12 lg:p-14 space-y-6">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/15 text-rose-300 text-xs font-extrabold uppercase tracking-wider">
                    <Rocket size={14} className="text-rose-400" />
                    <span>Begin Your Preparation</span>
                  </div>

                  <h2 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-[1.14]">
                    Ready for Your Next{" "}
                    <span className="text-rose-400">Competitive Exam?</span>
                  </h2>

                  <p className="text-slate-300 max-w-xl text-sm sm:text-base leading-relaxed">
                    Create your student account to access curated courses, downloadable study materials, and timed CBT mock tests from{" "}
                    <span className="font-semibold text-white">Gyan Prapti Academy</span>.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <Link
                      href="/register"
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-[#991b1b] hover:bg-[#b91c1c] text-white font-bold text-sm shadow-lg transition-all"
                    >
                      <UserPlus size={16} />
                      <span>Create Student Account</span>
                      <ArrowRight size={16} />
                    </Link>

                    <Link
                      href="/login"
                      className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm transition-all"
                    >
                      <span>Sign In to Dashboard</span>
                      <ArrowRight size={16} />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5 h-full min-h-[260px] lg:min-h-[380px]">
                  <img
                    src="/images/study-focus.jpg"
                    alt="Focused study workspace with notebooks and laptop"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </div>
              </div>
            </div>
          </section>
        </LazySection>
      </main>

      <Footer />

      {/* Video Modal */}
      <AnimatePresence>
        {isVideoModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setIsVideoModalOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-4 border-b border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-red-600 flex items-center justify-center text-white">
                    <Play size={13} className="fill-white" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white"><span className="text-[#1d4ed8]">Gyan</span> <span className="text-[#b91c1c]">Prapti Academy</span> Orientation</h3>
                    <p className="text-[10px] text-slate-400">Official YouTube Video Channel</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsVideoModalOpen(false)}
                  className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Video Player */}
              <div className="relative pt-[56.25%] bg-black">
                <iframe
                  className="absolute inset-0 w-full h-full"
                  src="https://www.youtube.com/embed/P6ift-kfenw?autoplay=1&rel=0"
                  title="Gyan Prapti Academy Orientation & Strategy Masterclass"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>

              <div className="p-4 bg-slate-950 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-medium">
                  Watch structured playlists for CSAT, Placement Preparation, Defence & Banking on our official channel.
                </span>
                <a
                  href={GPA_YOUTUBE_CHANNEL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-red-600 hover:bg-red-500 text-white font-bold shrink-0 transition"
                >
                  <span>Open YouTube Channel</span>
                  <ExternalLink size={13} />
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
