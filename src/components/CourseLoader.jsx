import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchCourseById } from "@/api/apiClient";

/**
 * Loads the course named in the URL and hands it to the page.
 * An unknown link shows "Course not found" instead of some other course.
 * `load` must be the same function on every render.
 */
export default function CourseLoader({ slug, load = fetchCourseById, children }) {
  const [state, setState] = useState({ slug: null, course: null, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load(slug).then(
      (course) => { if (active) setState({ slug, course, error: "" }); },
      (err) => { if (active) setState({ slug, course: null, error: err.message }); },
    );
    return () => { active = false; };
  }, [slug, attempt, load]);

  if (state.slug !== slug) {
    return (
      <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-6">
        <p role="status" className="text-sm font-semibold text-slate-500 dark:text-slate-400">Loading course...</p>
      </main>
    );
  }

  if (state.error) {
    return (
      <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Course could not be loaded</h1>
        <p role="alert" className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">{state.error}</p>
        <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-6 px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition">
          Try again
        </button>
      </main>
    );
  }

  if (!state.course) {
    return (
      <main className="min-h-dvh bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Course not found</h1>
        <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">
          This link may be old, or the course may have been removed.
        </p>
        <Link href="/courses" className="mt-6 px-6 py-3 rounded-2xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm transition">
          See all courses
        </Link>
      </main>
    );
  }

  // The key resets the page's own state when the course changes
  return <div key={state.course.id} className="contents">{children(state.course)}</div>;
}
