"use client";

import { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Briefcase,
  Calendar,
  MapPin,
  Building,
  GraduationCap,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Search,
  ExternalLink,
  Users,
  Award,
  Send,
} from "lucide-react";

export default function CareersPage() {
  const [selectedCat, setSelectedCat] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [selectedJob, setSelectedJob] = useState(null);
  const [formSuccess, setFormSuccess] = useState(false);
  const [formError, setFormError] = useState("");
  const [applicantName, setApplicantName] = useState("");
  const [department, setDepartment] = useState("");
  const [designation, setDesignation] = useState("");
  const [campus, setCampus] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [email, setEmail] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");

  const departments = [
    "Quantitative Aptitude & Vedic Maths",
    "Logical & Analytical Reasoning",
    "UPSC CSAT & Reading Comprehension",
    "Campus Placement Coding & DSA",
    "English Language & Verbal Ability",
    "Banking & Financial Awareness",
    "Defence & SSB Guidance",
  ];

  const designations = [
    "Senior Faculty / Mentor",
    "Assistant Faculty",
    "Subject Matter Expert (SME)",
    "Mock Test & Content Creator",
    "Academic Counselor",
  ];

  const campuses = [
    "Noida Main Campus",
    "Delhi Mukherjee Nagar Center",
    "Online Live Studio (Hybrid)",
    "Remote / Pan India",
  ];

  const handleNameChange = (e) => {
    const cleaned = e.target.value.replace(/[^A-Za-z\s]/g, "");
    setApplicantName(cleaned);
    if (formError) setFormError("");
  };

  const handleMobileChange = (e) => {
    const cleaned = e.target.value.replace(/\D/g, "").slice(0, 10);
    setMobileNumber(cleaned);
    if (formError) setFormError("");
  };

  const handleApplicationSubmit = (e) => {
    e.preventDefault();
    if (!applicantName.trim()) {
      setFormError("Please enter a valid name (only alphabets allowed).");
      return;
    }
    if (!department || !designation || !campus) {
      setFormError("Please select Department, Designation, and Campus.");
      return;
    }
    if (mobileNumber.length !== 10) {
      setFormError("Please enter a valid 10-digit mobile number.");
      return;
    }
    setFormError("");
    setFormSuccess(true);
  };

  const categories = ["All", "Banking", "Civil Services", "Defence", "Placement", "GPA Faculty"];

  const jobPostings = [
    {
      id: "job_1",
      title: "SBI PO 2026 — Probationary Officers (2,000+ Posts)",
      organization: "State Bank of India (SBI)",
      category: "Banking",
      location: "Pan India",
      eligibility: "Any Graduate (Awaiting final year eligible)",
      deadline: "30 April 2026",
      type: "Government Examination",
      status: "Active Notification",
      salary: "₹65,780/month + Perks",
      description: "State Bank of India has announced official notification for Probationary Officers. Prelims + Mains pattern with Quantitative, Reasoning, English, and General Awareness.",
      applyUrl: "https://sbi.co.in/careers",
      prepLink: "/courses?category=banking",
    },
    {
      id: "job_2",
      title: "UPSC Civil Services & CSAT 2026 Notification",
      organization: "Union Public Service Commission (UPSC)",
      category: "Civil Services",
      location: "All India Services (IAS / IPS / IFS)",
      eligibility: "Bachelor's Degree in Any Discipline",
      deadline: "15 May 2026",
      type: "Union Government Examination",
      status: "Official Calendar",
      salary: "Pay Level 10 (₹56,100 - ₹1,77,500)",
      description: "Preliminary examination consists of GS Paper 1 and CSAT Paper 2 (qualifying at 33%). High competition requires rigorous practice of analytical reasoning and reading comprehension.",
      applyUrl: "https://upsc.gov.in",
      prepLink: "/courses?category=csat",
    },
    {
      id: "job_3",
      title: "TCS National Qualifier Test (NQT) & Digital Drive 2026",
      organization: "Tata Consultancy Services (TCS)",
      category: "Placement",
      location: "Pan India / Tech Hubs",
      eligibility: "B.Tech / B.E / MCA / M.Sc (2025/2026 Batch)",
      deadline: "25 May 2026",
      type: "Corporate Campus Recruitment",
      status: "Registration Open",
      salary: "₹3.6 LPA - ₹9.0 LPA",
      description: "National qualifier test evaluates Foundation Section (Numerical Ability, Reasoning Ability, Verbal Ability) and Advanced Coding. Benchmark scores qualify for Digital and Prime roles.",
      applyUrl: "https://www.tcs.com/careers",
      prepLink: "/courses?category=placement",
    },
    {
      id: "job_4",
      title: "NDA & NA Exam II 2026 (Officer Cadets)",
      organization: "Ministry of Defence / UPSC",
      category: "Defence",
      location: "National Defence Academy, Khadakwasla",
      eligibility: "12th Class Pass (PCM for Air Force & Navy)",
      deadline: "10 June 2026",
      type: "Permanent Commission",
      status: "Notification Announced",
      salary: "Stipend ₹56,100/month during training",
      description: "Direct entry into Indian Army, Navy, and Air Force. Written exam covers Mathematics (300 Marks) and General Ability Test (GAT - 600 Marks) followed by 5-Day SSB Interview.",
      applyUrl: "https://joinindianarmy.nic.in",
      prepLink: "/courses?category=defence",
    },
    {
      id: "job_5",
      title: "Senior Quantitative Aptitude & Speed Maths Mentor",
      organization: "Gyan Prapti Academy (GPA)",
      category: "GPA Faculty",
      location: "Noida / Hybrid / Remote",
      eligibility: "3+ Years teaching CAT / CSAT / Banking with track record",
      deadline: "Rolling Admissions",
      type: "Full-Time Faculty",
      status: "Urgent Hiring",
      salary: "Competitive CTC + Performance Incentives",
      description: "Join Dr. Rajesh Kumar's academic team to deliver interactive video lectures, formulate proctored mock test series, and guide thousands of serious government exam aspirants.",
      applyUrl: "#apply-gpa",
      prepLink: "/about",
    },
    {
      id: "job_6",
      title: "CDS II 2026 — Combined Defence Services (IMA/OTA/AFA)",
      organization: "Union Public Service Commission (UPSC)",
      category: "Defence",
      location: "Dehradun / Chennai / Hyderabad",
      eligibility: "Degree from a Recognized University",
      deadline: "20 June 2026",
      type: "Defence Services",
      status: "Upcoming",
      salary: "Level 10 (Starting ₹56,100)",
      description: "Recruitment for Indian Military Academy, Naval Academy, Air Force Academy, and Officers Training Academy. Testing English, General Knowledge, and Elementary Mathematics.",
      applyUrl: "https://upsc.gov.in",
      prepLink: "/courses?category=defence",
    },
  ];

  const filteredJobs = jobPostings.filter((job) => {
    const matchesCat = selectedCat === "All" || job.category === selectedCat;
    const matchesSearch =
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.organization.toLowerCase().includes(searchQuery.toLowerCase()) ||
      job.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleApplyClick = (job) => {
    if (job.category === "GPA Faculty" || job.applyUrl === "#apply-gpa") {
      setSelectedJob(job);
      setShowApplyModal(true);
    } else {
      window.open(job.applyUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />

      <main className="flex-1 pt-28 sm:pt-32 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        {/* Header Hero */}
        <div className="text-center max-w-3xl mx-auto mb-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-500/10 dark:bg-red-500/20 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-black uppercase tracking-widest">
            <Briefcase size={14} /> Official Careers & Examination Notifications
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
            Upcoming Exam Drives & <span className="text-red-600 dark:text-red-500">Career Alerts</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Track active government vacancies, corporate placement notifications, eligibility deadlines, and explore teaching careers at Gyan Prapti Academy.
          </p>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-sm mb-8 space-y-4">
          <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
            {/* Category pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setSelectedCat(c)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCat === c
                      ? "bg-red-600 text-white shadow-sm shadow-red-600/30"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Search Input */}
            <div className="relative min-w-[260px]">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search job drives, exams, SBI..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
              />
            </div>
          </div>
        </div>

        {/* Jobs List Grid */}
        <div className="space-y-4">
          {filteredJobs.length === 0 ? (
            <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700">
              <Briefcase size={36} className="mx-auto text-slate-300 dark:text-slate-600 mb-3" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-300">No recruitment notifications found</p>
              <p className="text-xs text-slate-400 mt-1">Try selecting a different exam stream or clearing your search filter.</p>
            </div>
          ) : (
            filteredJobs.map((job) => (
              <div
                key={job.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs hover:border-red-500/40 hover:shadow-md transition-all space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200/60 dark:border-red-500/20">
                        {job.status}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {job.category}
                      </span>
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                        {job.salary}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                      {job.title}
                    </h3>
                    <p className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                      <Building size={13} className="text-slate-400" /> {job.organization} · <MapPin size={13} className="text-slate-400" /> {job.location}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Link
                      href={job.prepLink}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition"
                    >
                      <GraduationCap size={14} className="text-red-600" /> {job.category === "GPA Faculty" ? "About GPA" : "Prep Course"}
                    </Link>

                    <button
                      onClick={() => handleApplyClick(job)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white shadow-xs transition"
                    >
                      {job.category === "GPA Faculty" ? "Apply Now" : "Official Portal"} <ExternalLink size={13} />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {job.description}
                </p>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between text-[11px] text-slate-500 gap-2">
                  <div className="flex items-center gap-4">
                    <span><strong className="text-slate-700 dark:text-slate-300">Eligibility:</strong> {job.eligibility}</span>
                    <span><strong className="text-slate-700 dark:text-slate-300">Type:</strong> {job.type}</span>
                  </div>
                  <div className="flex items-center gap-1 font-bold text-rose-600 dark:text-rose-400">
                    <Calendar size={13} /> Apply by: {job.deadline}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* GPA Hiring Banner */}
        <div className="mt-12 rounded-3xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white p-8 sm:p-10 shadow-xl relative overflow-hidden">
          <div className="relative z-10 max-w-2xl space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-white text-[11px] font-black uppercase tracking-wider backdrop-blur-md">
              <Sparkles size={13} /> Join Our Academic Network
            </span>
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight leading-tight">
              Teach at Gyan Prapti Academy
            </h2>
            <p className="text-sm text-red-100 leading-relaxed">
              Are you an experienced subject expert in Quantitative Aptitude, Reasoning, CSAT, or Corporate Coding? Join GPA to build high-impact curriculum, mentor thousands of aspirants, and deliver verified video courses.
            </p>
            <button
              onClick={() => {
                setSelectedJob(jobPostings.find((j) => j.id === "job_5"));
                setShowApplyModal(true);
              }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-white text-red-600 hover:bg-red-50 text-xs font-black shadow-lg transition duration-200"
            >
              Submit Faculty Application <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </main>

      {/* Apply to GPA Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 w-full max-w-lg p-6 sm:p-8 shadow-2xl relative space-y-5 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white">
                  Apply for GPA Faculty Position
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedJob?.title || "Academic Faculty Role"}
                </p>
              </div>
              <button
                onClick={() => {
                  setShowApplyModal(false);
                  setFormSuccess(false);
                }}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-red-600 transition"
              >
                ✕
              </button>
            </div>

            {formSuccess ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 size={24} />
                </div>
                <h4 className="text-base font-black text-slate-900 dark:text-white">Application Submitted!</h4>
                <p className="text-xs text-slate-500">
                  Our academic recruitment team will review your profile and reach out via email / phone within 48 hours.
                </p>
                <button
                  onClick={() => {
                    setShowApplyModal(false);
                    setFormSuccess(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
                >
                  Close
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleApplicationSubmit}
                className="space-y-4"
              >
                {formError && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-600 dark:text-red-400">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                    Name (Special characters are not allowed) *
                  </label>
                  <input
                    required
                    type="text"
                    value={applicantName}
                    onChange={handleNameChange}
                    placeholder="Ex. Akshay Kumar (Only alphabets allowed)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Department *
                    </label>
                    <select
                      required
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                    >
                      <option value="">--Select Department--</option>
                      {departments.map((dept) => (
                        <option key={dept} value={dept}>
                          {dept}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Designation *
                    </label>
                    <select
                      required
                      value={designation}
                      onChange={(e) => setDesignation(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                    >
                      <option value="">--Select Designation--</option>
                      {designations.map((des) => (
                        <option key={des} value={des}>
                          {des}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Campus *
                    </label>
                    <select
                      required
                      value={campus}
                      onChange={(e) => setCampus(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                    >
                      <option value="">--Select Campus--</option>
                      {campuses.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Mobile Number (Special characters are not allowed) *
                    </label>
                    <input
                      required
                      type="tel"
                      inputMode="numeric"
                      maxLength={10}
                      value={mobileNumber}
                      onChange={handleMobileChange}
                      placeholder="Enter ten digits (Only digits allowed)"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Email Address *
                    </label>
                    <input
                      required
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="faculty@email.com"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">
                      Resume / LinkedIn Link *
                    </label>
                    <input
                      required
                      type="url"
                      value={resumeUrl}
                      onChange={(e) => setResumeUrl(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-red-500 transition"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-black transition shadow-md shadow-red-600/30 flex items-center justify-center gap-1.5"
                >
                  <Send size={13} /> Submit Faculty Application
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
