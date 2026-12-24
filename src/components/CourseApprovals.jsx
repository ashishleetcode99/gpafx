import { useEffect, useState } from "react";
import { Check, ExternalLink, Eye, RefreshCw, X } from "lucide-react";
import { fetchCourseApprovals, reviewCourse } from "@/api/apiClient";
import { chapterTitle, chaptersOf, rupees } from "@/utils/courses";
import { CARD, ERROR_TEXT, INPUT, LABEL, SECONDARY_BUTTON, SUCCESS_TEXT } from "@/utils/formStyles";

const FIELDS = {
  title: "Title", thumbnailUrl: "Photo", price: "Price", originalPrice: "Price before discount", category: "Category", level: "Level",
  duration: "Duration", description: "Description", highlights: "What students will learn", videos: "Lectures",
};
const show = (name, value) => {
  if (name === "price" || name === "originalPrice") return rupees(value);
  if (name === "thumbnailUrl" && value) return <img src={value} alt="" className="mt-1 w-40 aspect-[16/9] rounded-lg object-contain bg-slate-100 dark:bg-slate-800" />;
  if (name === "videos") {
    const chapters = chaptersOf(value || []).filter((c) => c.name).length;
    return `${value?.length || 0} lectures${chapters ? ` in ${chapters} ${chapters === 1 ? "chapter" : "chapters"}` : ""}`;
  }
  return (Array.isArray(value) ? value.join(", ") : value) || "empty";
};
const isSame = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function CourseReview({ course, onDecided }) {
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const chapters = chaptersOf(course.videos);
  const noteId = `course-note-${course.id}`;
  const changed = course.current && Object.keys(course.current).filter((name) => FIELDS[name] && !isSame(course.current[name], course[name]));

  const decide = async (decision) => {
    setBusy(true);
    setError("");
    try {
      await reviewCourse(course.id, decision, note.trim());
      onDecided(course, decision);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <li className="py-6 space-y-3">
      <div>
        <p className="text-xs font-bold text-amber-800 dark:text-amber-300">{changed ? "Changes to a live course" : "New course"}</p>
        <h3 className="text-base font-bold text-slate-900 dark:text-white break-words">{course.title}</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {[course.instructor?.name, rupees(course.price), course.category, course.duration].filter(Boolean).join(" · ")}
        </p>
      </div>

      {changed ? (
        <dl className="space-y-2 text-sm">
          {changed.map((name) => (
            <div key={name}>
              <dt className="font-semibold text-slate-900 dark:text-white">{FIELDS[name]}</dt>
              <dd className="text-slate-600 dark:text-slate-400 break-words">Now: {show(name, course.current[name])}</dd>
              <dd className="text-slate-900 dark:text-slate-100 break-words">New: {show(name, course[name])}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <>
          {course.thumbnailUrl && <img src={course.thumbnailUrl} alt="" className="w-40 aspect-[16/9] rounded-lg object-contain bg-slate-100 dark:bg-slate-800" />}
          <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line">{course.description}</p>
        </>
      )}

      <a href={`/courses/${course.id}/preview`} target="_blank" rel="opener" className={SECONDARY_BUTTON}><Eye size={14} /> See it as a student</a>

      <details className="text-sm">
        <summary className="cursor-pointer py-2 font-semibold text-slate-900 dark:text-white">Lectures ({course.videos?.length || 0})</summary>
        {chapters.map((chapter) => (
          <div key={chapter.name}>
            {chapterTitle(chapter, chapters) && <h4 className="mt-2 font-semibold text-slate-900 dark:text-white break-words">{chapterTitle(chapter, chapters)}</h4>}
            <ol className="space-y-1">
              {chapter.lectures.map((lecture) => (
                <li key={lecture.id}>
                  <a href={lecture.youtubeUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 py-1.5 text-slate-700 dark:text-slate-300 hover:underline">
                    {lecture.index + 1}. {lecture.title}{lecture.isFree && " (free preview)"} <ExternalLink size={13} className="shrink-0" />
                  </a>
                </li>
              ))}
            </ol>
          </div>
        ))}
      </details>

      {rejecting && (
        <div>
          <label htmlFor={noteId} className={LABEL}>Reason (the teacher will see this)</label>
          <textarea id={noteId} rows={2} autoFocus maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={INPUT} />
        </div>
      )}
      {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        {rejecting ? (
          <>
            <button type="button" disabled={busy || !note.trim()} onClick={() => decide("REJECTED")} className="px-4 py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold disabled:opacity-60 transition">{busy ? "Saving..." : "Reject course"}</button>
            <button type="button" disabled={busy} onClick={() => setRejecting(false)} className={SECONDARY_BUTTON}>Cancel</button>
          </>
        ) : (
          <>
            <button type="button" disabled={busy} onClick={() => decide("APPROVED")} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-60 transition"><Check size={14} /> {busy ? "Saving..." : "Approve and publish"}</button>
            <button type="button" disabled={busy} onClick={() => setRejecting(true)} className={SECONDARY_BUTTON}><X size={14} /> Reject</button>
          </>
        )}
      </div>
    </li>
  );
}

/** Courses that teachers sent. Nothing here is on the website until the admin approves it. */
export default function CourseApprovals() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = () => {
    setCourses(null);
    setError("");
    setMessage("");
    fetchCourseApprovals().then(setCourses, (err) => setError(err.message));
  };
  useEffect(load, []);

  const decided = (course, decision) => {
    setCourses((prev) => prev.filter((c) => c.id !== course.id));
    setMessage(decision === "APPROVED" ? `"${course.title}" is now on the website.` : `"${course.title}" was sent back to the teacher.`);
  };

  return (
    <section aria-labelledby="course-approvals-title" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="course-approvals-title" className="text-lg font-bold text-slate-900 dark:text-white">Course approvals</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">Check the price and lectures. To set a different price, approve the course and then edit it in Manage Courses.</p>
        </div>
        <button type="button" onClick={load} className={SECONDARY_BUTTON}><RefreshCw size={14} /> Refresh</button>
      </div>
      <p role="status" className={message ? `mt-4 ${SUCCESS_TEXT}` : "sr-only"}>{message}</p>
      {error ? <p role="alert" className={`mt-4 ${ERROR_TEXT}`}>{error}</p>
        : !courses ? <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Loading courses...</p>
        : courses.length === 0 ? <p className="mt-6 text-sm text-slate-600 dark:text-slate-400">No courses are waiting for approval.</p>
        : <ul className="divide-y divide-slate-200 dark:divide-slate-800">{courses.map((c) => <CourseReview key={c.id} course={c} onDecided={decided} />)}</ul>}
    </section>
  );
}
