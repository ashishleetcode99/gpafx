"use client";

import { BrandText } from "@/components/BrandName";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import {
  Star,
  Users,
  Clock,
  Award,
  BookOpen,
  GraduationCap,
  Download,
  Play,
  Lock,
  ShoppingCart,
  ArrowLeft,
  CheckCircle2,
  X,
  Sparkles,
  ShieldCheck,
  Check,
} from "lucide-react";
import { getYouTubeId } from "@/utils/youtube";
import { fetchEnrollmentStatus } from "@/api/apiClient";
import { chapterTitle, chaptersOf, discountOf, isFullCourse, rupees } from "@/utils/courses";

function IncludedCourses({ courses }) {
  return (
    <section aria-labelledby="included-title" className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
      <h2 id="included-title" className="text-lg font-black text-slate-900 dark:text-white">Courses you get</h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Every teacher's course, and each new one as soon as it is added.</p>
      <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
        {courses.map((c) => (
          <li key={c.id}>
            <Link href={`/courses/${c.slug}`} className="flex items-center justify-between gap-3 py-3 group">
              <span className="min-w-0">
                <span className="block text-sm font-bold text-slate-900 dark:text-white break-words group-hover:underline">{c.title}</span>
                {c.instructor && <span className="block text-xs text-slate-600 dark:text-slate-400">By {c.instructor.name}</span>}
              </span>
              <span className="shrink-0 text-xs text-slate-600 dark:text-slate-400">{c.lectures} {c.lectures === 1 ? "lecture" : "lectures"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AboutTeacher({ instructor }) {
  return (
    <section aria-labelledby="teacher-title" className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
      <h2 id="teacher-title" className="text-lg font-black text-slate-900 dark:text-white">About your teacher</h2>
      <div className="mt-4 flex items-start gap-4">
        <img src={instructor.profileImage || "/gpa-logo-clean.png"} alt="" className="w-16 h-16 shrink-0 rounded-2xl object-cover" />
        <div className="min-w-0">
          <p className="text-base font-bold text-slate-900 dark:text-white">{instructor.name}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">{[instructor.title, instructor.qualification, instructor.experience].filter(Boolean).join(" · ")}</p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line break-words">{instructor.bio}</p>
    </section>
  );
}

/** The public page of a course. In a preview its teacher or an admin sees the latest edits, and nothing can be bought. */
export default function CourseDetailsPage({ course, preview = false }) {
  const router = useRouter();
  const { user } = useAuth();
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [activePreviewVideo, setActivePreviewVideo] = useState(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const { instructor } = course;
  const isFull = isFullCourse(course);

  useEffect(() => {
    if (!user || preview) return undefined;
    let active = true;
    fetchEnrollmentStatus(course.id).then(
      ({ status }) => {
        if (!active) return;
        setIsEnrolled(status === "APPROVED");
        setIsPending(status === "PENDING");
      },
      (err) => console.error("Could not check whether this course was bought:", err),
    );
    return () => { active = false; };
  }, [course.id, user?.id, preview]);

  const lectures = course.videos || [];
  const chapters = chaptersOf(lectures);
  const freeLecture = lectures.find((v) => v.isFree && getYouTubeId(v.youtubeUrl));

  const discountPercent = discountOf(course);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />

      <main className="flex-1 pt-24 sm:pt-28 pb-24">
        {preview && (
          <p role="status" className="px-4 py-3 text-center text-sm font-semibold bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-100">
            Preview: students will see this page after the admin approves it. Close this tab to go back.
          </p>
        )}
        {/* Breadcrumb Bar */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex items-center justify-between">
            <Link
              href="/courses"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 transition"
            >
              <ArrowLeft size={15} /> Back to Courses
            </Link>
            <span className="text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider">
              {course.category}
            </span>
          </div>
        </div>

        {/* Hero Course Header */}
        <div className="bg-gradient-to-b from-white via-slate-50 to-slate-100 dark:from-slate-900 dark:via-slate-900/80 dark:to-slate-950 border-b border-slate-200 dark:border-slate-800 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-xs font-black uppercase tracking-wider border border-red-200 dark:border-red-500/20">
                <GraduationCap size={14} /> Official GPA Comprehensive Course Series
              </div>

              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                {course.title}
              </h1>

              <p className="text-slate-600 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-2xl font-normal">
                <BrandText text={course.description} />
              </p>

              {/* Metadata Badges */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-6 pt-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                {course.rating > 0 && <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 px-3 py-1 rounded-full border border-amber-200 dark:border-amber-500/20">
                  <Star size={14} className="fill-amber-400 text-amber-400" />
                  <span>{course.rating}</span>
                  <span className="text-slate-500 dark:text-slate-400 font-normal">({course.totalRatings} ratings)</span>
                </div>}

                {course.duration && <div className="flex items-center gap-1.5">
                  <Clock size={15} className="text-red-500" />
                  <span>{course.duration}</span>
                </div>}

                <div className="flex items-center gap-1.5">
                  <BookOpen size={15} className="text-blue-500" />
                  <span>{isFull ? `${course.includes.length} ${course.includes.length === 1 ? "course" : "courses"} included` : lectures.length ? `${lectures.length} Video ${lectures.length === 1 ? "Lecture" : "Lectures"}` : "Lectures coming soon"}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Award size={15} className="text-emerald-500" />
                  <span>{course.level || "Intermediate"}</span>
                </div>
              </div>
            </div>

            {/* Instructor Quick Card */}
            {instructor && <div className="lg:col-span-4 flex items-center gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md">
              <img
                src={instructor.profileImage || "/gpa-logo-clean.png"}
                alt={instructor.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-red-500 shadow-sm"
              />
              <div>
                <span className="text-[11px] font-black uppercase text-red-600 dark:text-red-400 tracking-wider">
                  Lead Academic Faculty
                </span>
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  {instructor.name}
                </h2>
                {instructor.title && <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {instructor.title}
                </p>}
              </div>
            </div>}
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left 8 Cols - Details & Syllabus */}
            <div className="lg:col-span-8 space-y-10">
              {/* Highlights: What you will learn */}
              {course.highlights?.length > 0 && <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-4">
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 size={20} className="text-emerald-500" /> What You Will Master
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  {course.highlights.map((highlight, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
                      <span className="w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-200 dark:border-emerald-500/20">
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>
              </div>}

              {isFull && <IncludedCourses courses={course.includes} />}

              {/* Curriculum Accordion */}
              {!isFull && <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">Structured Course Curriculum</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {lectures.length === 1 ? "1 lecture" : `${lectures.length} lectures`} available now
                    </p>
                  </div>
                  {freeLecture && <button
                    type="button"
                    onClick={() => setActivePreviewVideo(freeLecture)}
                    className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                  >
                    <Play size={13} className="fill-red-500" /> Watch Free Preview
                  </button>}
                </div>

                {lectures.length === 0 ? (
                  <p className="text-sm text-slate-600 dark:text-slate-400">Lectures for this course have not been added yet. Please check back soon.</p>
                ) : (
                  chapters.map((chapter) => (
                    <section key={chapter.name} aria-label={chapterTitle(chapter, chapters) || "Lectures"}>
                      {chapterTitle(chapter, chapters) && <h4 className="mb-2 text-sm font-bold text-slate-900 dark:text-white break-words">{chapterTitle(chapter, chapters)}</h4>}
                      <ol className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden bg-white dark:bg-slate-950">
                        {chapter.lectures.map((lecture) => (
                          <li key={lecture.id} className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                            <div className="flex items-center gap-3 min-w-0">
                              {lecture.youtubeUrl ? (
                                <Play size={14} className="text-emerald-500 fill-emerald-500 shrink-0" />
                              ) : (
                                <Lock size={14} className="text-slate-500 dark:text-slate-400 shrink-0" />
                              )}
                              <span className="min-w-0 break-words">{lecture.index + 1}. {lecture.title}</span>
                              {lecture.isFree && (
                                <span className="shrink-0 px-2 py-0.5 rounded text-[11px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  Free Preview
                                </span>
                              )}
                            </div>
                            <span className="shrink-0 text-slate-500 dark:text-slate-400 font-mono text-[11px]">{lecture.duration}</span>
                          </li>
                        ))}
                      </ol>
                    </section>
                  ))
                )}
              </div>}

              {instructor?.bio && <AboutTeacher instructor={instructor} />}

              {/* Course Features Guarantee */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                    <BookOpen size={20} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Full Syllabus Access</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Unrestricted lifetime access to all recorded video lessons & revision updates.
                    </p>
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-3.5">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <ShieldCheck size={20} />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Proctored Mocks Included</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Full-length 120-minute CBT test series with webcam monitoring and instant scorecards.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right 4 Cols - Sticky Enrollment Card */}
            <div className="lg:col-span-4">
              <div className="sticky top-28 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-xl space-y-6">
                {course.thumbnailUrl && <img src={course.thumbnailUrl} alt="" className="w-full aspect-[16/9] rounded-2xl object-contain bg-slate-100 dark:bg-slate-800" />}

                {/* Price Display */}
                <div>
                  <div className="flex items-baseline gap-3 mb-1">
                    <span className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
                      {rupees(course.price)}
                    </span>
                    {discountPercent > 0 && <span className="text-sm text-slate-500 dark:text-slate-400 line-through font-bold">
                      {rupees(course.originalPrice)}
                    </span>}
                  </div>
                  {discountPercent > 0 && <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
                    {discountPercent}% OFF
                  </span>}
                </div>

                {/* Primary CTA Button */}
                {preview ? (
                  <p className="w-full py-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-center text-xs font-bold text-slate-600 dark:text-slate-300">The "Enroll Now" button comes here</p>
                ) : isEnrolled ? (
                  <Link
                    href={`/courses/${course.slug}/learn`}
                    className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition shadow-lg shadow-slate-900/15 flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 size={16} /> Enrolled • Continue Learning
                  </Link>
                ) : isPending ? (
                  <Link
                    href={`/courses/${course.slug}/payment`}
                    className="w-full py-4 rounded-2xl bg-amber-600 hover:bg-amber-700 text-white font-black text-xs transition shadow-lg shadow-amber-600/30 flex items-center justify-center gap-2"
                  >
                    <Clock size={16} /> Payment Pending Verification
                  </Link>
                ) : (
                  <Link
                    href={`/courses/${course.slug}/payment`}
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-xs transition shadow-xl shadow-slate-900/15 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <ShoppingCart size={16} /> Enroll Now & Start Learning
                  </Link>
                )}

                {/* Free Preview Trigger */}
                {freeLecture && <button
                  type="button"
                  onClick={() => setActivePreviewVideo(freeLecture)}
                  className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition flex items-center justify-center gap-2"
                >
                  <Play size={14} className="fill-red-500 text-red-500" /> Watch Free Video Lecture
                </button>}

                {/* Features List */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3 text-xs font-semibold text-slate-600 dark:text-slate-400">
                  <div className="flex items-center justify-between">
                    <span>Course Format</span>
                    <span className="font-bold text-slate-900 dark:text-white">Online Video Playlists</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Duration</span>
                    <span className="font-bold text-slate-900 dark:text-white">{course.duration}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{isFull ? "Courses" : "Lectures"}</span>
                    <span className="font-bold text-slate-900 dark:text-white">{(isFull ? course.includes : lectures).length || "Coming soon"}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>CBT Mocks Included</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">Yes (Proctored)</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Access Validity</span>
                    <span className="font-bold text-slate-900 dark:text-white">Lifetime Access</span>
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 font-medium leading-relaxed">
                  🔒 30-Day Money-Back Guarantee. Direct admissions desk verification via UPI QR payment.
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />

      {/* Video Preview Modal */}
      {activePreviewVideo && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl overflow-hidden shadow-2xl">
            <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-red-600/20 text-red-500 flex items-center justify-center">
                  <Play size={16} className="fill-red-500" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white line-clamp-1">
                    {activePreviewVideo.title}
                  </h3>
                  <p className="text-xs text-slate-400">GPA Video Lecture Preview</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActivePreviewVideo(null)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition"
              >
                <X size={18} />
              </button>
            </div>

            <div className="relative aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${getYouTubeId(activePreviewVideo.youtubeUrl)}?autoplay=1&rel=0`}
                title={activePreviewVideo.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
