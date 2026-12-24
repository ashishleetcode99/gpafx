import { BrandText } from "@/components/BrandName";
import Link from "next/link";
import TiltCard from "./TiltCard";
import { discountOf, isFullCourse } from "@/utils/courses";
import { Star, Clock, ArrowRight } from "lucide-react";

function getCourseImage(category = "") {
  const c = String(category).toLowerCase();
  if (c.includes("csat") || c.includes("upsc")) return "/images/course-csat.webp";
  if (c.includes("place") || c.includes("campus")) return "/images/course-placement.webp";
  if (c.includes("defen") || c.includes("nda") || c.includes("cds")) return "/images/course-defence.webp";
  if (c.includes("bank") || c.includes("sbi") || c.includes("ibps")) return "/images/course-banking.webp";
  return "/images/hero-campus.webp";
}

export default function CourseCard({ course, compact = false }) {
  const discountPercent = discountOf(course);

  const courseUrl = `/courses/${course.slug || course.id}`;
  const thumbSrc = course.thumbnailUrl || getCourseImage(course.category);

  return (
    <TiltCard className="h-full rounded-2xl shadow-sm hover:shadow-xl transition-all duration-300">
      <article className="group h-full flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all duration-300 hover:border-[#991b1b]/40">
        {/* Course Photograph Header */}
        <Link href={courseUrl} className="aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800 block">
          <img
            src={thumbSrc}
            alt={course.title}
            className="w-full h-full object-contain"
            loading="lazy"
          />
        </Link>

        {/* Card Body */}
        <div className={compact ? "p-4 flex flex-col flex-1" : "p-5 sm:p-6 flex flex-col flex-1"}>
          {/* Labels sit below the photo so they never cover the text printed on it */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="px-2.5 py-1 rounded-full bg-[#072167] text-white text-[11px] font-bold uppercase tracking-wider">
              {course.category}
            </span>
            {!compact && discountPercent > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-emerald-700 text-white text-[11px] font-bold">
                {discountPercent}% OFF
              </span>
            )}
          </div>
          <Link href={courseUrl} className="block group/title">
            <h3 className={`${compact ? "text-sm sm:text-base" : "text-base sm:text-lg"} font-extrabold text-slate-900 dark:text-white tracking-tight line-clamp-2 group-hover/title:text-[#991b1b] dark:group-hover/title:text-red-400 transition-colors`}>
              {course.title}
            </h3>
          </Link>

          {(course.instructor || isFullCourse(course)) && (
            <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isFullCourse(course) ? "All teachers, all courses" : `By ${course.instructor.name}`}
            </p>
          )}

          <p className={`mt-1.5 ${compact ? "text-xs line-clamp-2" : "text-xs sm:text-sm line-clamp-2"} leading-relaxed text-slate-600 dark:text-slate-400 flex-grow`}>
            <BrandText text={course.description} />
          </p>

          {!compact && (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-semibold">
              {course.duration && <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 px-2.5 py-1">
                <Clock size={12} className="text-slate-500 dark:text-slate-400" />
                {course.duration}
              </span>}
              {course.rating > 0 && <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 dark:bg-amber-500/10 px-2.5 py-1 text-amber-700 dark:text-amber-400">
                <Star size={12} className="fill-amber-400 text-amber-400" />
                {course.rating}
              </span>}
            </div>
          )}

          {/* Footer Action */}
          <div className={`mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2`}>
            {!compact ? (
              <div>
                <span className="text-lg font-black text-slate-900 dark:text-white font-mono">
                  ₹{(course.price / 100).toFixed(0)}
                </span>
                {discountPercent > 0 && (
                  <span className="ml-1.5 text-xs text-slate-500 dark:text-slate-400 line-through">
                    ₹{(course.originalPrice / 100).toFixed(0)}
                  </span>
                )}
              </div>
            ) : null}

            <Link
              href={courseUrl}
              className="inline-flex items-center gap-1.5 py-1 text-xs font-extrabold text-[#991b1b] dark:text-red-400 hover:gap-2.5 transition-all"
            >
              <span>Explore Course</span>
              <ArrowRight size={13} />
            </Link>
          </div>
        </div>
      </article>
    </TiltCard>
  );
}
