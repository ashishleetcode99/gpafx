"use client";

import BrandName from "@/components/BrandName";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { getCompletedLectures, saveCompletedLectures } from "@/utils/courseProgress";
import { getYouTubeId } from "@/utils/youtube";
import { GPA_YOUTUBE_CHANNEL } from "@/data/mock-data";
import { fetchEnrollmentStatus } from "@/api/apiClient";
import { chapterTitle, chaptersOf, isFullCourse } from "@/utils/courses";
import CourseMaterials from "@/components/CourseMaterials";
import {
  Play,
  Video,
  ArrowLeft,
  Award,
  Lock,
  Clock,
  ShieldCheck,
  CheckCircle2,
  ChevronRight,
  ChevronLeft,
  Check,
  BookOpen,
  Sparkles,
} from "lucide-react";

export default function CourseLearnPage({ course }) {
  const { user } = useAuth();
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [enrollmentStatus, setEnrollmentStatus] = useState("NONE");
  const [completedLessons, setCompletedLessons] = useState([]);
  const [activeTab, setActiveTab] = useState("overview"); // overview, notes, resources

  useEffect(() => {
    setCompletedLessons(getCompletedLectures(course));

    if (!user) return undefined;
    let active = true;
    fetchEnrollmentStatus(course.id).then(
      ({ status }) => { if (active) setEnrollmentStatus(status); },
      (err) => console.error("Could not check whether this course was bought:", err),
    );
    return () => { active = false; };
  }, [course, user]);

  const toggleLessonCompleted = (id) => {
    const next = completedLessons.includes(id) ? completedLessons.filter((i) => i !== id) : [...completedLessons, id];
    setCompletedLessons(next);
    saveCompletedLectures(course, next);
  };

  const videos = course.videos || [];
  const chapters = chaptersOf(videos);
  // The server sends every link to an admin and to the course's own teacher
  const isStaff = ["admin", "teacher"].includes(user?.role) && videos.every((v) => v.youtubeUrl);
  const hasAccess = isStaff || enrollmentStatus === "APPROVED";
  const currentVideo = videos[activeVideoIndex];
  // The server leaves out the link of a lecture this viewer may not watch
  const isLocked = !currentVideo?.youtubeUrl;
  const videoId = getYouTubeId(currentVideo?.youtubeUrl);
  const firstFreeIndex = videos.findIndex((v) => v.isFree);

  const progressPercent = videos.length ? Math.round((completedLessons.length / videos.length) * 100) : 0;

  if (!course.videos?.length) {
    return (
      <main className="min-h-dvh bg-slate-900 text-white flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold">{course.title}</h1>
        {isFullCourse(course) ? (
          <ul className="mt-6 w-full max-w-lg space-y-2 text-left">
            {course.includes.map((c) => (
              <li key={c.id}>
                <Link href={`/courses/${c.slug}/learn`} className="block px-4 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 transition">
                  <span className="block text-sm font-bold break-words">{c.title}</span>
                  {c.instructor && <span className="block text-xs text-slate-300">By {c.instructor.name}</span>}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 max-w-sm text-sm text-slate-300">Lectures for this course have not been added yet. Please check back soon.</p>
        )}
        <Link href={`/courses/${course.slug}`} className="mt-6 px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition">Back to course</Link>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-900 text-white flex flex-col font-sans">
      {/* Top Learning Header */}
      <header className="bg-slate-950 px-4 sm:px-6 py-3 border-b border-slate-800 flex items-center justify-between z-20 shrink-0">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          <Link
            href={`/courses/${course.slug}`}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition flex items-center gap-1.5 text-xs font-bold shrink-0"
          >
            <ArrowLeft size={16} /> <span className="hidden sm:inline">Course Home</span>
          </Link>
          <div className="min-w-0">
            <h1 className="text-xs sm:text-sm font-extrabold text-white truncate">{course.title}</h1>
            <p className="text-[11px] sm:text-[11px] text-slate-400 font-medium hidden sm:block">
              <BrandName /> Official Video Learning Suite
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* Progress Bar Header */}
          <div className="hidden md:flex items-center gap-2 text-xs font-bold text-slate-300 mr-2">
            <span className="text-[11px] text-slate-400">Progress:</span>
            <div className="w-24 h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="font-mono text-emerald-400 text-xs">{progressPercent}%</span>
          </div>

          {isStaff ? (
            <span className="px-3 py-1.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs">Staff preview</span>
          ) : enrollmentStatus === "APPROVED" ? (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-bold text-xs flex items-center gap-1.5">
              <CheckCircle2 size={15} /> <span className="hidden sm:inline">Enrolled & Verified</span>
            </span>
          ) : enrollmentStatus === "PENDING" ? (
            <Link
              href={`/courses/${course.slug}/payment`}
              className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold text-xs flex items-center gap-1.5 hover:bg-amber-500/20 transition"
            >
              <Clock size={15} /> <span className="hidden sm:inline">Payment Pending</span>
            </Link>
          ) : (
            <Link
              href={`/courses/${course.slug}/payment`}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 font-bold text-xs text-white transition flex items-center gap-1.5 shadow-md shadow-slate-900/15"
            >
              <Lock size={14} /> <span>Unlock Full Course</span>
            </Link>
          )}

          <a
            href={GPA_YOUTUBE_CHANNEL}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:flex px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 font-bold text-xs text-slate-200 transition items-center gap-1.5"
          >
            <Video size={14} /> YouTube
          </a>
        </div>
      </header>

      {/* Main Split Player Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Left: Video Player & Lecture Meta */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-slate-950 p-4 sm:p-6">
          {/* Responsive Embedded YouTube iFrame OR Lock Gate */}
          {isLocked ? (
            <div className="relative aspect-video rounded-3xl overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border border-slate-800 shadow-2xl flex flex-col items-center justify-center p-6 sm:p-10 text-center">
              <div className="w-16 h-16 rounded-2xl bg-red-600/10 border border-red-500/30 text-red-500 flex items-center justify-center mb-4 shadow-xl shadow-slate-900/15">
                <Lock size={32} />
              </div>
              <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-red-500/20 text-red-400 mb-2">
                Premium Lecture • Access Restricted
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-white max-w-lg">
                {currentVideo.title}
              </h3>
              <p className="text-xs text-slate-400 max-w-md mt-2 leading-relaxed">
                {enrollmentStatus === "PENDING"
                  ? "Your payment proof is currently under review by our admissions desk. Access will automatically activate once confirmed."
                  : "This lecture, formula cheat-sheets, and CBT mock tests are reserved for enrolled students. Complete UPI payment to unlock full access."}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/courses/${course.slug}/payment`}
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold text-xs transition shadow-lg shadow-slate-900/15 flex items-center gap-2 hover:scale-[1.02]"
                >
                  <Lock size={16} /> Unlock Full Course • Enroll Now
                </Link>
                {firstFreeIndex !== -1 && (
                  <button
                    onClick={() => setActiveVideoIndex(firstFreeIndex)}
                    className="px-5 py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-2"
                  >
                    <Play size={15} className="text-emerald-400" /> Watch Free Preview Lecture
                  </button>
                )}
              </div>
            </div>
          ) : !videoId ? (
            <div role="alert" className="aspect-video rounded-3xl bg-black border border-slate-800 flex items-center justify-center p-6 text-center text-sm text-slate-300">
              This lecture's video link is not working. Please tell the academy.
            </div>
          ) : (
            <div className="relative aspect-video rounded-3xl overflow-hidden bg-black border border-slate-800 shadow-2xl">
              <iframe
                key={videoId}
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`}
                title={currentVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          )}

          {/* Lecture Navigation Controls */}
          <div className="mt-4 flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900 border border-slate-800">
            <button
              type="button"
              onClick={() => activeVideoIndex > 0 && setActiveVideoIndex(activeVideoIndex - 1)}
              disabled={activeVideoIndex === 0}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition"
            >
              <ChevronLeft size={16} /> Previous
            </button>

            <button
              type="button"
              onClick={() => toggleLessonCompleted(currentVideo.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
                completedLessons.includes(currentVideo.id)
                  ? "bg-emerald-600 text-white"
                  : "bg-slate-800 hover:bg-slate-700 text-slate-200"
              }`}
            >
              <Check size={14} strokeWidth={3} />
              {completedLessons.includes(currentVideo.id) ? "Completed" : "Mark as Completed"}
            </button>

            <button
              type="button"
              onClick={() => activeVideoIndex < videos.length - 1 && setActiveVideoIndex(activeVideoIndex + 1)}
              disabled={activeVideoIndex >= videos.length - 1}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition"
            >
              Next <ChevronRight size={16} />
            </button>
          </div>

          {/* Lecture Info Header */}
          <div className="mt-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-xs font-bold mb-2">
                <Video size={14} /> Lecture {activeVideoIndex + 1} of {videos.length}
              </div>
              <h2 className="text-xl font-black text-white">{currentVideo.title}</h2>
              <p className="text-xs text-slate-400 mt-1">{course.instructor && `By ${course.instructor.name} • `}<BrandName /></p>
            </div>

            <div className="flex items-center gap-3">
              <Link
                href="/mock-tests"
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md shadow-slate-900/15"
              >
                <Award size={15} /> Practice CBT Exam
              </Link>
            </div>
          </div>

          {/* Tabs: Overview, Notes & Attached Files */}
          <div className="mt-6">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-2 mb-4">
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  activeTab === "overview" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Lecture Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("resources")}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                  activeTab === "resources" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                Notes, Videos & Tests
              </button>
            </div>

            {activeTab === "overview" && (
              <div className="space-y-4 text-xs text-slate-300 leading-relaxed bg-slate-900/60 p-5 rounded-2xl border border-slate-800">
                <p>
                  In this session, students learn foundational theorems, problem-solving shortcuts, and elimination techniques specifically calibrated for government and placement entrance tests.
                </p>
                <div className="p-3.5 rounded-xl bg-slate-800/80 border border-slate-700/80 font-mono text-[11px] text-amber-300">
                  ⚡ Pro-Tip: After viewing this lecture, take the corresponding 120-minute CBT Mock Test to benchmark your speed and accuracy.
                </div>
              </div>
            )}

            {activeTab === "resources" && (
              hasAccess
                ? <CourseMaterials courseId={course.id} />
                : <p className="text-sm text-slate-400 flex items-center gap-2"><Lock size={16} /> Notes and tests open after you join this course.</p>
            )}
          </div>
        </div>

        {/* Right: Course Curriculum Playlist */}
        <div className="w-full lg:w-96 bg-slate-900 border-l border-slate-800 flex flex-col shrink-0 overflow-y-auto">
          <div className="p-5 border-b border-slate-800 bg-slate-950">
            <h3 className="text-sm font-bold text-white">Course Syllabus & Lessons</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {videos.length} Lectures • {completedLessons.length} Completed
            </p>
          </div>

          <div className="p-3 space-y-2 flex-1">
            {chapters.map((chapter) => (
              <section key={chapter.name} aria-label={chapterTitle(chapter, chapters) || "Lectures"} className="space-y-2">
                {chapterTitle(chapter, chapters) && <h4 className="px-1 pt-3 text-xs font-bold text-slate-200 break-words">{chapterTitle(chapter, chapters)}</h4>}
                {chapter.lectures.map((vid) => {
                  const idx = vid.index;
                  const isActive = activeVideoIndex === idx;
                  const isVidFree = Boolean(vid.isFree);
                  const isVidLocked = !vid.youtubeUrl;
                  const isCompleted = completedLessons.includes(vid.id);

                  return (
                    <button
                      key={vid.id || idx}
                      onClick={() => setActiveVideoIndex(idx)}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 ${
                        isActive
                          ? "border-red-500/60 bg-red-600/10 text-white font-bold"
                          : "border-slate-800 bg-slate-950/40 hover:bg-slate-800/60 text-slate-300"
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          isCompleted
                            ? "bg-emerald-600 text-white"
                            : isActive
                            ? "bg-red-600 text-white"
                            : isVidLocked
                            ? "bg-slate-800/80 text-slate-400"
                            : "bg-slate-800 text-emerald-400"
                        }`}
                      >
                        {isCompleted ? <Check size={14} strokeWidth={3} /> : isVidLocked ? <Lock size={14} /> : <Play size={14} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold line-clamp-2">{vid.title}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] text-slate-400">{vid.duration}</span>
                          {isVidFree ? (
                            <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300">
                              PREVIEW
                            </span>
                          ) : isVidLocked ? (
                            <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-red-500/10 text-red-400">
                              LOCKED
                            </span>
                          ) : (
                            <span className="text-[11px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-400">
                              UNLOCKED
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </section>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}
