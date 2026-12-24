"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import CourseCard from "@/components/CourseCard";
import { isOnSale } from "@/utils/courses";
import { fetchCourses } from "@/api/apiClient";
import { ArrowRight } from "lucide-react";

export default function PremiumCourses() {
  const [courses, setCourses] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCourses().then(
      // An admin's list also has courses that are not on sale
      (list) => { if (active) setCourses(list.filter(isOnSale)); },
      (err) => {
        console.error("Homepage courses could not be loaded:", err);
        if (active) setFailed(true);
      },
    );
    return () => { active = false; };
  }, []);

  return (
    <section className="bg-[#faf7f2] dark:bg-slate-900 py-16 sm:py-24 px-4 sm:px-6 lg:px-8 transition-colors duration-200 border-y border-slate-200/70 dark:border-slate-800">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left Editorial Heading Column */}
          <div className="lg:col-span-4 space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <span className="w-7 h-[2px] bg-[#991b1b]" />
              <span className="text-[11px] uppercase tracking-[0.26em] text-[#991b1b] dark:text-red-400 font-extrabold">
                EXPLORE OUR COURSES
              </span>
            </div>

            <h2 className="font-editorial text-3xl sm:text-4xl font-normal text-[#07162c] dark:text-white leading-[1.15]">
              Discover the Right Course for Your Goals
            </h2>

            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Get access to structured courses for UPSC CSAT, Placement Preparation, Defence Exams, and Banking.
            </p>

            <div className="pt-2">
              <Link
                href="/courses"
                className="inline-flex items-center gap-2 rounded-full bg-[#991b1b] hover:bg-[#7f1d1d] px-6 py-3 text-xs font-bold text-white shadow-md transition-all"
              >
                <span>View All Courses</span>
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>

          {/* Right Horizontal 4-Card Row */}
          <div className="lg:col-span-8">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
              {!courses?.length && (
                <p role="status" className="col-span-full py-10 text-center text-sm text-slate-600 dark:text-slate-300">
                  {failed ? "Courses could not be loaded. Please refresh the page." : courses ? "New courses are coming soon." : "Loading courses..."}
                </p>
              )}
              {courses?.slice(0, 4).map((course) => (
                <CourseCard key={course.id} course={course} compact />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
