"use client";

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
  Download,
  Play,
  Lock,
  ChevronDown,
  ShoppingCart,
  ArrowLeft,
  CheckCircle2,
  X,
  Sparkles,
  ShieldCheck,
  Check,
} from "lucide-react";
import { mockCourses, mockUsers } from "@/data/mock-data";

export default function CourseDetailsPage({ params }) {
  const router = useRouter();
  const { user } = useAuth();
  const [expandedModule, setExpandedModule] = useState("module_1");
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [activePreviewVideo, setActivePreviewVideo] = useState(null);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const getYouTubeId = (url) => {
    if (!url) return "dQw4w9WgXcQ";
    const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
    return m ? m[1] : url.length === 11 ? url : "dQw4w9WgXcQ";
  };

  const resolvedParams = params ?? null;
  const slug = resolvedParams?.slug || "upsc-csat-paper2-accelerator";

  const course = mockCourses.find((c) => c.slug === slug || c.id === slug) || mockCourses[0];
  const instructor =
    mockUsers.find((u) => u.id === course?.instructorId) ||
    mockUsers[1] || {
      name: "Dr. Rajesh Kumar",
      title: "Senior Faculty, Quantitative Aptitude & Speed Maths",
      profileImage: "/gpa-logo-clean.png",
      email: "faculty@gpaacademy.in",
    };

  useEffect(() => {
    if (!course) return;
    try {
      const stored = localStorage.getItem("gpa_enrolled_courses");
      if (stored) {
        const list = JSON.parse(stored);
        if (list.includes(course.id) || list.includes(course.slug)) {
          setIsEnrolled(true);
        }
      }
    } catch {}

    const studentId = user?.email || user?.id;
    if (studentId) {
      import("@/api/apiClient").then(({ fetchEnrollmentStatus }) => {
        if (fetchEnrollmentStatus) {
          fetchEnrollmentStatus(studentId, course.id)
            .then((res) => {
              if (res?.status === "APPROVED") {
                setIsEnrolled(true);
                setIsPending(false);
              } else if (res?.status === "PENDING") {
                setIsPending(true);
                setIsEnrolled(false);
              }
            })
            .catch(() => {});
        }
      });
    }
  }, [course, user]);

  if (!course || !instructor) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mb-4">Course not found</h1>
        <Link href="/courses" className="px-6 py-3 rounded-2xl bg-red-600 text-white font-bold text-xs">
          ← Back to Courses
        </Link>
      </div>
    );
  }

  // Generate course lessons
  const courseLessons = Array.from({ length: Math.min(12, course.lessons || 10) }, (_, i) => ({
    id: `lesson_${i + 1}`,
    title: `Module ${Math.floor(i / 4) + 1}: Lesson ${(i % 4) + 1}`,
    duration: 35 + ((i * 7) % 25),
    isFree: i < 2,
    order: i + 1,
  }));

  const modules = Array.from({ length: Math.ceil(courseLessons.length / 4) }, (_, i) => ({
    id: `module_${i + 1}`,
    title: `Module ${i + 1}: Core Concepts & Drills`,
    lessons: courseLessons.slice(i * 4, (i + 1) * 4),
  }));

  const originalPrice = course.originalPrice ?? course.price * 2;
  const discountPercent =
    course.originalPrice && course.originalPrice > course.price
      ? Math.round(((course.originalPrice - course.price) / course.originalPrice) * 100)
      : 50;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />

      <main className="flex-1 pt-24 sm:pt-28 pb-24">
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
                {course.description}
              </p>

              {/* Metadata Badges */}
              <div className="flex flex-wrap items-center gap-3 sm:gap-6 pt-2 text-xs font-bold text-slate-600 dark:text-slate-300">
                <div className="flex items-center gap-1.5 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 px-3 py-1 rounded-full border border-amber-200 dark:border-amber-500/20">
                  <Star size={14} className="fill-amber-400 text-amber-400" />
                  <span>{course.rating || 4.9}</span>
                  <span className="text-slate-400 font-normal">({course.totalRatings || 870} ratings)</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Clock size={15} className="text-red-500" />
                  <span>{course.duration || "12 Weeks"}</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <BookOpen size={15} className="text-blue-500" />
                  <span>{course.lessons || 12} Video Lectures</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <Award size={15} className="text-emerald-500" />
                  <span>{course.level || "Intermediate"}</span>
                </div>
              </div>
            </div>

            {/* Instructor Quick Card */}
            <div className="lg:col-span-4 flex items-center gap-4 p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-md">
              <img
                src={instructor.profileImage || "/gpa-logo-clean.png"}
                alt={instructor.name}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-red-500 shadow-sm"
              />
              <div>
                <span className="text-[10px] font-black uppercase text-red-600 dark:text-red-400 tracking-wider">
                  Lead Academic Faculty
                </span>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                  {instructor.name}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                  {instructor.title || "Senior Faculty, Competitive Examinations"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Layout */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Left 8 Cols - Details & Syllabus */}
            <div className="lg:col-span-8 space-y-10">
              {/* Highlights: What you will learn */}
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-4">
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle2 size={20} className="text-emerald-500" /> What You Will Master
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
                  {course.highlights?.map((highlight, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-medium">
                      <span className="w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5 border border-emerald-200 dark:border-emerald-500/20">
                        <Check size={12} strokeWidth={3} />
                      </span>
                      <span>{highlight}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Curriculum Accordion */}
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
                <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">Structured Course Curriculum</h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {modules.length} Modules • {courseLessons.length} Detailed Concept Lectures
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const firstFree = course.videos?.find((v) => v.isFree) || course.videos?.[0];
                      setActivePreviewVideo({
                        title: firstFree?.title || `${course.title} — Preview`,
                        youtubeUrl: firstFree?.youtubeUrl || "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                      });
                    }}
                    className="text-xs font-bold text-red-600 dark:text-red-400 hover:underline flex items-center gap-1"
                  >
                    <Play size={13} className="fill-red-500" /> Watch Free Preview
                  </button>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden">
                  {modules.map((module) => (
                    <div key={module.id} className="bg-slate-50/50 dark:bg-slate-900/50">
                      <button
                        type="button"
                        onClick={() => setExpandedModule(expandedModule === module.id ? null : module.id)}
                        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-slate-100/60 dark:hover:bg-slate-800/50 transition"
                      >
                        <div className="flex items-center gap-3">
                          <ChevronDown
                            size={18}
                            className={`text-slate-400 transition-transform ${expandedModule === module.id ? "rotate-180" : ""}`}
                          />
                          <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white">
                            {module.title}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 font-semibold">
                          {module.lessons.length} Lessons
                        </span>
                      </button>

                      {expandedModule === module.id && (
                        <div className="bg-white dark:bg-slate-950 divide-y divide-slate-100 dark:divide-slate-800/60">
                          {module.lessons.map((lesson, idx) => (
                            <div
                              key={lesson.id}
                              className="px-6 py-3.5 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300"
                            >
                              <div className="flex items-center gap-3">
                                {lesson.isFree ? (
                                  <Play size={14} className="text-emerald-500 fill-emerald-500 shrink-0" />
                                ) : (
                                  <Lock size={14} className="text-slate-400 shrink-0" />
                                )}
                                <span>{lesson.title}</span>
                                {lesson.isFree && (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                    Free Preview
                                  </span>
                                )}
                              </div>
                              <span className="text-slate-400 font-mono text-[11px]">{lesson.duration}m</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>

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
                {/* Price Display */}
                <div>
                  <div className="flex items-baseline gap-3 mb-1">
                    <span className="text-3xl sm:text-4xl font-black text-slate-900 dark:text-white">
                      ₹{(course.price / 100).toFixed(0)}
                    </span>
                    <span className="text-sm text-slate-400 line-through font-bold">
                      ₹{(originalPrice / 100).toFixed(0)}
                    </span>
                  </div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30">
                    {discountPercent}% OFF • Limited Time Offer
                  </span>
                </div>

                {/* Primary CTA Button */}
                {isEnrolled ? (
                  <Link
                    href={`/courses/${course.slug}/learn`}
                    className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs transition shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2"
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
                    className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-black text-xs transition shadow-xl shadow-red-600/35 hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2"
                  >
                    <ShoppingCart size={16} /> Enroll Now & Start Learning
                  </Link>
                )}

                {/* Free Preview Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    const firstFree = course.videos?.find((v) => v.isFree) || course.videos?.[0];
                    setActivePreviewVideo({
                      title: firstFree?.title || `${course.title} — Preview`,
                      youtubeUrl: firstFree?.youtubeUrl || "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                    });
                  }}
                  className="w-full py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition flex items-center justify-center gap-2"
                >
                  <Play size={14} className="fill-red-500 text-red-500" /> Watch Free Video Lecture
                </button>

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
                    <span>Lectures</span>
                    <span className="font-bold text-slate-900 dark:text-white">{course.lessons} Lectures</span>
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
