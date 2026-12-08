"use client";

import { useState, useEffect } from "react";
import CategoryCard from "@/components/CategoryCard";
import { StaggerGrid, StaggerItem } from "@/components/MotionPrimitives";
import { getExamCategories, defaultExamCategories } from "@/utils/content-store";

export default function ExamCategories() {
  const [examCategories, setExamCategories] = useState(defaultExamCategories);

  useEffect(() => {
    setExamCategories(getExamCategories());
  }, []);

  return (
    <section className="py-20 sm:py-24 px-4 sm:px-6 lg:px-8 bg-[#faf7f2] dark:bg-slate-950/90 transition-colors duration-200 relative overflow-hidden">
      {/* Subtle Academic Architecture Watermark */}
      <div className="absolute inset-0 flex items-end justify-center opacity-[0.045] dark:opacity-[0.06] pointer-events-none select-none overflow-hidden">
        <img
          src="/landmark-dome.svg"
          alt=""
          className="w-[820px] max-w-none translate-y-12"
          loading="lazy"
        />
      </div>

      <div className="mx-auto max-w-7xl relative z-10 pb-6">
        {/* Section Header */}
        <div className="mb-14 text-center">
          <div className="inline-flex items-center gap-2.5 justify-center">
            <span className="w-7 h-[1.5px] bg-[#991b1b]" />
            <span className="text-xs uppercase tracking-[0.26em] text-[#991b1b] dark:text-red-400 font-extrabold">
              EXAM CATEGORIES
            </span>
            <span className="w-7 h-[1.5px] bg-[#991b1b]" />
          </div>

          <h2 className="mt-3 font-editorial text-3xl sm:text-4xl md:text-5xl font-normal text-[#07162c] dark:text-white tracking-tight">
            Choose Your{" "}
            <span className="relative inline-block text-[#991b1b] dark:text-red-400">
              Target
              <svg
                className="absolute -bottom-1.5 left-0 w-full h-2.5 text-[#991b1b]/65 pointer-events-none"
                viewBox="0 0 100 12"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <path
                  d="M2 8C25 3 75 3 98 8"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
            </span>{" "}
            Exams Path
          </h2>
          <p className="mt-3.5 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl mx-auto font-normal">
            Select your goal and access curated syllabus, comprehensive video lectures, topic-wise notes, and full-length simulated CBT mocks.
          </p>
        </div>

        {/* 4 Equal-Height Cards Grid */}
        <StaggerGrid className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 items-stretch">
          {examCategories.map((category) => (
            <StaggerItem key={category.label} className="h-full">
              <CategoryCard {...category} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      </div>

      {/* Curved Navy & Crimson Decorative Bottom Transition */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 overflow-hidden leading-none">
        <svg
          className="relative block w-full h-6 sm:h-8"
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M0,36 C360,0 1080,0 1440,36 L1440,48 L0,48 Z"
            fill="#991b1b"
            fillOpacity="0.14"
          />
          <path
            d="M0,42 C420,10 1020,10 1440,42 L1440,48 L0,48 Z"
            fill="#07162c"
            fillOpacity="0.18"
          />
        </svg>
      </div>
    </section>
  );
}
