"use client";

import BrandName from "@/components/BrandName";
import { useState } from "react";
import { motion } from "framer-motion";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { sendJobApplication } from "@/api/apiClient";
import { RefreshCw, CheckCircle2, AlertCircle, Upload, Briefcase, GraduationCap, Laptop, TrendingUp, ShieldCheck } from "lucide-react";

const DEPARTMENTS = [
  "UPSC CSAT & Reading Comprehension",
  "Placement Preparation (Coding & DSA)",
  "Quantitative Aptitude & Vedic Maths",
  "Logical & Analytical Reasoning",
  "English Language & Verbal Ability",
  "Banking & Financial Awareness",
  "Defence & SSB Guidance",
  "Academic Operations & Counseling",
];

const DESIGNATIONS = [
  "Senior Faculty / Mentor",
  "Assistant Faculty",
  "Subject Matter Expert (SME)",
  "Mock Test & Content Creator",
  "Academic Counselor",
  "Operations Executive",
];

const CAMPUSES = [
  "Noida Main Campus",
  "Delhi Mukherjee Nagar Center",
  "Online Live Studio (Hybrid)",
  "Remote / Pan India",
];

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Your resume could not be read. Please choose the file again."));
    reader.readAsDataURL(file);
  });
}

function generateCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export default function CareersPage() {
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [campus, setCampus] = useState("");
  const [mobile, setMobile] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [securityCode, setSecurityCode] = useState(() => generateCode());
  const [enteredCode, setEnteredCode] = useState("");
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);

  const handleResumeChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) {
      setResumeFile(null);
      return;
    }
    setSubmitted(false);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Upload Resume: PDF format only.");
      e.target.value = "";
      setResumeFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Upload Resume: File size must be under 5 MB.");
      e.target.value = "";
      setResumeFile(null);
      return;
    }
    setError("");
    setResumeFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (sending) return;
    setError("");
    setSubmitted(false);

    const trimmedName = name.trim();
    if (!/^[A-Za-z\s]{2,}$/.test(trimmedName)) {
      setError("Name must contain only alphabets and spaces (special characters are not allowed).");
      return;
    }
    if (!department) {
      setError("Please select a Department.");
      return;
    }
    if (!designation) {
      setError("Please select a Designation.");
      return;
    }
    if (!campus) {
      setError("Please select a Campus.");
      return;
    }
    if (!/^\d{10}$/.test(mobile.trim())) {
      setError("Mobile Number must be exactly 10 digits (only digits allowed).");
      return;
    }
    if (!resumeFile) {
      setError("Please upload your Resume (PDF only, under 5 MB).");
      return;
    }
    if (enteredCode.trim().toUpperCase() !== securityCode) {
      setError("The verification code you entered does not match. Please try again.");
      setSecurityCode(generateCode());
      setEnteredCode("");
      return;
    }

    setSending(true);
    try {
      await sendJobApplication({
        name: trimmedName,
        department,
        designation,
        campus,
        mobile: mobile.trim(),
        resume: await readAsDataUrl(resumeFile),
      });
    } catch (err) {
      setError(err.message);
      return;
    } finally {
      setSending(false);
    }

    setSubmitted(true);
    setName("");
    setDepartment("");
    setDesignation("");
    setCampus("");
    setMobile("");
    setResumeFile(null);
    setEnteredCode("");
    setSecurityCode(generateCode());
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#fbf8f3] dark:bg-slate-950 text-slate-900 dark:text-slate-100 relative overflow-x-hidden">
      {/* Subtle Ambient Background Accents */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute top-32 -left-24 w-96 h-96 rounded-full bg-[#072167]/5 dark:bg-blue-500/5 blur-3xl" />
        <div className="absolute bottom-20 -right-24 w-96 h-96 rounded-full bg-[#991b1b]/5 dark:bg-red-500/5 blur-3xl" />
      </div>
      <Navbar />

      {/* Top Banner matching reference (with clearance for fixed Navbar) */}
      <section className="relative pt-32 pb-14 sm:pt-36 sm:pb-16 w-full overflow-hidden bg-[#07162c] flex items-center justify-center">
        <img
          src="/images/hero-campus.webp"
          alt="Careers at Gyan Prapti Academy"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#07162c]/95 via-[#07162c]/80 to-[#991b1b]/75" />
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 text-center px-4 max-w-3xl mx-auto"
        >
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-white/90 text-[11px] font-bold uppercase tracking-widest mb-3">
            <Briefcase className="w-3.5 h-3.5 text-amber-300" /> We Are Hiring
          </span>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-serif font-bold tracking-wide text-white uppercase">
            CAREERS AT GPA
          </h1>
          <p className="mt-3 text-xs sm:text-sm md:text-base text-slate-200 font-medium leading-relaxed">
            Join <BrandName className="font-semibold" /> &mdash; Empower learners across UPSC CSAT, Placement Preparation, Defence &amp; Banking Exams.
          </p>
        </motion.div>
      </section>

      {/* Full-Page Split Layout */}
      <main className="relative z-10 flex-1 py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Column: Why Join GPA + Mentorship Photo + Hiring Steps */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5 space-y-6"
          >

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#991b1b] dark:text-red-400">
                Life at <BrandName />
              </p>
              <h2 className="mt-1.5 text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Build India&apos;s Next-Gen Exam Prep
              </h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                We&apos;re looking for passionate educators, subject matter experts, and academic mentors who love simplifying complex concepts.
              </p>

              <div className="mt-6 space-y-4">
                {[
                  {
                    icon: GraduationCap,
                    title: "High-Impact Mentorship",
                    desc: "Guide serious aspirants for UPSC CSAT, Campus Placements, Defence & Banking.",
                    color: "bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400",
                  },
                  {
                    icon: Laptop,
                    title: "Studio & Remote Flexibility",
                    desc: "Teach from our Noida/Delhi studios or collaborate remotely from anywhere in India.",
                    color: "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400",
                  },
                  {
                    icon: TrendingUp,
                    title: "Curriculum Ownership",
                    desc: "Design mock tests, question banks, and structured video series with full creative freedom.",
                    color: "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400",
                  },
                  {
                    icon: ShieldCheck,
                    title: "Transparent Hiring Process",
                    desc: "Fast-track resume review, a short demo lecture, and direct onboarding with our academic lead.",
                    color: "bg-red-50 dark:bg-red-950/50 text-[#991b1b] dark:text-red-400",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.title}
                      className="flex items-start gap-3.5 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:border-slate-300 dark:hover:border-slate-700 transition bg-slate-50/60 dark:bg-slate-950/40"
                    >
                      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">{item.desc}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 3-Step Hiring Process */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white mb-4">
                3-Step Hiring Process
              </h3>
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { step: "01", label: "Apply Online" },
                  { step: "02", label: "Demo Lecture" },
                  { step: "03", label: "Join GPA" },
                ].map((s) => (
                  <div key={s.step} className="p-3 rounded-xl bg-[#fbf8f3] dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                    <span className="text-xs font-black text-[#991b1b] dark:text-red-400">{s.step}</span>
                    <p className="mt-1 text-xs font-bold text-slate-800 dark:text-slate-200">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>

          {/* Right Column: Application Form */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.55, delay: 0.15 }}
            className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-7 sm:p-10"
          >
            <div className="mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-xl font-black text-slate-900 dark:text-white">Faculty &amp; Staff Application Form</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Fill in your details below and upload your latest resume (PDF under 5 MB).
              </p>
            </div>
          {submitted && (
            <div role="status" className="mb-6 p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-start gap-3 text-emerald-800 dark:text-emerald-300 text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Application Submitted Successfully!</p>
                <p className="text-xs mt-0.5">
                  Thank you for applying to <BrandName className="font-semibold" /> (GPA). Our HR &amp; Academic team will review your resume and contact you shortly.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="mb-6 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-start gap-2.5 text-red-700 dark:text-red-300 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Name */}
            <div>
              <label htmlFor="careers-field-1" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Name (Special characters are not allowed)
              </label>
              <input id="careers-field-1"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.replace(/[^A-Za-z\s]/g, ""))}
                placeholder="Ex. Akshay Kumar (Only alphabets allowed)"
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] dark:focus:border-blue-500 transition"
              />
            </div>

            {/* Department */}
            <div>
              <label htmlFor="careers-field-2" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Department
              </label>
              <select id="careers-field-2"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] dark:focus:border-blue-500 transition"
              >
                <option value="">--Select Department--</option>
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            {/* Designation */}
            <div>
              <label htmlFor="careers-field-3" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Designation
              </label>
              <select id="careers-field-3"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] dark:focus:border-blue-500 transition"
              >
                <option value="">--Select Designation--</option>
                {DESIGNATIONS.map((des) => (
                  <option key={des} value={des}>
                    {des}
                  </option>
                ))}
              </select>
            </div>

            {/* Campus */}
            <div>
              <label htmlFor="careers-field-4" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Campus
              </label>
              <select id="careers-field-4"
                value={campus}
                onChange={(e) => setCampus(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] dark:focus:border-blue-500 transition"
              >
                <option value="">--Select Campus--</option>
                {CAMPUSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Mobile Number */}
            <div>
              <label htmlFor="careers-field-5" className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Mobile Number (Special characters are not allowed)
              </label>
              <input id="careers-field-5"
                type="tel"
                inputMode="numeric"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="Enter ten digits (Only digits allowed)"
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] dark:focus:border-blue-500 transition"
              />
            </div>

            {/* Upload Resume */}
            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Upload Resume (PDF Only - Select file under 5mb)
              </label>
              <div className="flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 overflow-hidden">
                <label className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-slate-100 dark:bg-slate-800 border-r border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  Choose file
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleResumeChange}
                    className="hidden"
                  />
                </label>
                <span className="px-3 text-xs text-slate-500 dark:text-slate-400 truncate">
                  {resumeFile ? resumeFile.name : "No file chosen"}
                </span>
              </div>
            </div>

            {/* Enter the code shown */}
            <div>
              <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                Enter the code shown
              </label>
              <div className="flex items-center gap-3 mb-2.5">
                <div
                  aria-label="Verification code"
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 font-mono text-base font-bold tracking-[0.35em] text-slate-800 dark:text-slate-100 select-none italic line-through decoration-slate-400/50"
                >
                  {securityCode}
                </div>
                <button
                  type="button"
                  onClick={() => setSecurityCode(generateCode())}
                  aria-label="Refresh code"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
              <input aria-label="Enter the code above"
                type="text"
                value={enteredCode}
                onChange={(e) => setEnteredCode(e.target.value.toUpperCase())}
                placeholder="Enter the code above"
                required
                className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] dark:focus:border-blue-500 transition"
              />
            </div>

            {/* Apply Button */}
            <div className="pt-2 flex justify-center">
              <button
                type="submit"
                disabled={sending}
                className="px-10 py-2.5 rounded-lg bg-[#991b1b] hover:bg-[#7f1d1d] text-white font-bold text-sm shadow-md transition disabled:opacity-60"
              >
                {sending ? "Sending..." : "Apply"}
              </button>
            </div>
          </form>
          </motion.div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
