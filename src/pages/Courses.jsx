"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import CourseCard from "@/components/CourseCard";
import { isOnSale } from "@/utils/courses";
import { fetchCourses } from "@/api/apiClient";
import { Search, BookOpen, Filter, ArrowUpDown, X, Check } from "lucide-react";

export default function CoursesPage() {
  const [searchParams] = useSearchParams();
  const queryCategory = searchParams.get("category");

  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedLevel, setSelectedLevel] = useState("All");
  const [sortBy, setSortBy] = useState("popular");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (queryCategory) {
      const catMap = {
        csat: "UPSC CSAT",
        upsc: "UPSC CSAT",
        placement: "Placement Preparation",
        campus: "Placement Preparation",
        defence: "Defence Exams",
        defense: "Defence Exams",
        banking: "Banking Exams",
      };
      const mapped = catMap[queryCategory.toLowerCase()] || queryCategory;
      setSelectedCategory(mapped);
    }
  }, [queryCategory]);

  const categories = ["All", "UPSC CSAT", "Placement Preparation", "Defence Exams", "Banking Exams"];
  const levels = ["All", "BEGINNER", "INTERMEDIATE", "ADVANCED"];

  // Filter & sort
  const [courses, setCourses] = useState([]);
  const [loadState, setLoadState] = useState("loading"); // loading, ready, failed

  const loadCourses = () => {
    setLoadState("loading");
    fetchCourses().then(
      (list) => { setCourses(list); setLoadState("ready"); },
      (err) => { console.error("Courses could not be loaded:", err); setLoadState("failed"); },
    );
  };
  useEffect(loadCourses, []);

  let filteredCourses = courses.filter((course) => {
    if (!isOnSale(course)) return false;
    let matchesCategory = selectedCategory === "All";
    if (!matchesCategory) {
      const sc = selectedCategory.toLowerCase();
      const cc = (course.category || "").toLowerCase();
      if (sc.includes("csat")) matchesCategory = cc.includes("csat");
      else if (sc.includes("placement") || sc.includes("ssc")) matchesCategory = cc.includes("placement") || cc.includes("ssc");
      else if (sc.includes("defence") || sc.includes("railway")) matchesCategory = cc.includes("defence") || cc.includes("railway");
      else if (sc.includes("banking")) matchesCategory = cc.includes("banking");
      else matchesCategory = cc.includes(sc);
    }

    let matchesLevel = selectedLevel === "All";
    if (!matchesLevel) {
      matchesLevel = (course.level || "").toUpperCase() === selectedLevel.toUpperCase();
    }

    const matchesSearch =
      course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (course.description || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      (course.highlights && course.highlights.some((h) => h.toLowerCase().includes(searchQuery.toLowerCase())));

    return matchesCategory && matchesLevel && matchesSearch;
  });

  if (sortBy === "price_low") {
    filteredCourses.sort((a, b) => a.price - b.price);
  } else if (sortBy === "price_high") {
    filteredCourses.sort((a, b) => b.price - a.price);
  } else if (sortBy === "rating") {
    filteredCourses.sort((a, b) => b.rating - a.rating);
  }

  const hasActiveFilters = selectedCategory !== "All" || selectedLevel !== "All" || searchQuery !== "" || sortBy !== "popular";

  const clearAllFilters = () => {
    setSelectedCategory("All");
    setSelectedLevel("All");
    setSearchQuery("");
    setSortBy("popular");
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />

      <main className="flex-1 pt-28 sm:pt-32 pb-24 px-4 sm:px-6 max-w-7xl mx-auto w-full">
        {/* Header Banner */}
        <div className="text-center max-w-3xl mx-auto mb-12 space-y-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-red-500/10 dark:bg-red-500/20 border border-red-500/30 text-red-600 dark:text-red-400 text-xs font-extrabold uppercase tracking-widest">
            <BookOpen size={14} /> Comprehensive Syllabus & Video Masterclasses
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-slate-900 dark:text-white">
            Explore All Exam Courses
          </h1>
          <p className="text-slate-600 dark:text-slate-400 text-sm sm:text-base font-medium">
            Learn from structured video playlists, concept breakdown modules, topic-wise practice questions, and authentic faculty explanations.
          </p>
        </div>

        {/* Filter & Search Bar */}
        <div className="space-y-4 mb-10">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative w-full md:w-96">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" size={18} />
              <input aria-label="Search courses, exams, concepts"
                type="text"
                placeholder="Search courses, exams, concepts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-semibold focus:outline-none focus:border-red-500 shadow-xs"
              />
            </div>

            {/* Level and Sort Selectors */}
            <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-start md:justify-end">
              <div className="flex items-center gap-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 whitespace-nowrap">
                <Filter size={14} className="text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400">Level:</span>
                <select
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(e.target.value)}
                  aria-label="Filter by course level"
                  className="bg-transparent font-bold focus:outline-none text-slate-900 dark:text-white cursor-pointer"
                >
                  {levels.map((lvl) => (
                    <option key={lvl} value={lvl} className="bg-white dark:bg-slate-900">
                      {lvl === "All" ? "All Levels" : lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 text-xs font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 whitespace-nowrap">
                <ArrowUpDown size={14} className="text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="text-slate-500 dark:text-slate-400">Sort:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort courses by"
                  className="bg-transparent font-bold focus:outline-none text-slate-900 dark:text-white cursor-pointer"
                >
                  <option value="popular" className="bg-white dark:bg-slate-900">Most Popular</option>
                  <option value="rating" className="bg-white dark:bg-slate-900">Highest Rated</option>
                  <option value="price_low" className="bg-white dark:bg-slate-900">Price: Low to High</option>
                  <option value="price_high" className="bg-white dark:bg-slate-900">Price: High to Low</option>
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-red-600 transition"
                  title="Clear all filters"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex flex-wrap items-center gap-2 w-full pb-2">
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
            <span className="text-xs text-slate-500 dark:text-slate-400 font-bold ml-auto shrink-0 pl-4 hidden sm:inline">
              Showing {filteredCourses.length} Courses
            </span>
          </div>
        </div>

        {/* Courses Grid */}
        <h2 className="sr-only">Courses</h2>
        {loadState !== "ready" ? (
          <div className="text-center py-20">
            <p role="status" className="text-sm font-semibold text-slate-600 dark:text-slate-400">
              {loadState === "loading" ? "Loading courses..." : "Courses could not be loaded. Check your connection."}
            </p>
            {loadState === "failed" && (
              <button type="button" onClick={loadCourses} className="mt-4 px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition">Try again</button>
            )}
          </div>
        ) : filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        ) : (
          <div className="text-center py-20 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8">
            <BookOpen size={48} className="mx-auto text-slate-500 dark:text-slate-400 mb-4" />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">No courses match your filter criteria</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Try resetting your filters or search keywords.</p>
            <button
              type="button"
              onClick={clearAllFilters}
              className="mt-4 px-5 py-2.5 rounded-xl bg-red-600 text-white font-bold text-xs"
            >
              Reset Filters
            </button>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
