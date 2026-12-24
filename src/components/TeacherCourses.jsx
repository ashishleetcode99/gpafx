import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Circle, Eye, Plus, Send } from "lucide-react";
import CourseForm from "@/components/CourseForm";
import CourseLectures from "@/components/CourseLectures";
import CourseNotes from "@/components/CourseNotes";
import { createCourseApi, fetchMyCourses, submitCourseForApproval, updateCourseApi } from "@/api/apiClient";
import { rupees } from "@/utils/courses";
import { CARD, ERROR_TEXT, PRIMARY_BUTTON, SECONDARY_BUTTON, SUCCESS_TEXT } from "@/utils/formStyles";

const AMBER = "bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30";
const RED = "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-red-200 dark:border-red-500/30";
const GREEN = "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30";
const GREY = "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700";

// What each state means, for a new course and for changes to a live one
const STATES = {
  DRAFT: { label: "Not sent yet", tone: GREY, fresh: "Finish the list below, then send it to the admin.", live: "Your changes are saved but not live. Send them to the admin." },
  PENDING: { label: "Waiting for admin", tone: AMBER, fresh: "It appears on the website after the admin approves it.", live: "Students see the old version until the admin approves your changes." },
  REJECTED: { label: "Needs changes", tone: RED, fresh: "Fix it and send it again.", live: "Students still see the old version. Fix it and send it again." },
  APPROVED: { label: "Up to date", tone: GREEN },
};

/** What a new course still needs. The server makes this list and checks it again on sending. */
function Checklist({ items, onOpen }) {
  const done = items.filter((item) => item.done).length;
  return (
    <div className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
      <p className="text-sm font-bold text-slate-900 dark:text-white">{done === items.length ? "Ready to send" : `Before you send: ${done} of ${items.length} done`}</p>
      <ul className="mt-1">
        {items.map((item) => (
          <li key={item.label} className="flex items-center gap-2 min-h-9 text-sm text-slate-700 dark:text-slate-300">
            {item.done
              ? <Check size={16} aria-label="Done" className="shrink-0 text-emerald-700 dark:text-emerald-400" />
              : <Circle size={16} aria-label="Not done" className="shrink-0 text-slate-500 dark:text-slate-400" />}
            <span>{item.label}</span>
            {!item.done && (item.section === "profile"
              ? <Link href="/dashboard/teacher/profile" aria-label={`Add: ${item.label}`} className="py-2 font-semibold text-red-700 dark:text-red-400 underline">Add</Link>
              : <button type="button" aria-label={`Add: ${item.label}`} onClick={() => onOpen(item.section)} className="py-2 font-semibold text-red-700 dark:text-red-400 underline">Add</button>)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A teacher's own courses: create, edit, add lectures and notes, and send to the admin. */
export default function TeacherCourses() {
  const [courses, setCourses] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [creating, setCreating] = useState(false);
  // The open section of one course: { id, section }
  const [open, setOpen] = useState(null);
  const [sendingId, setSendingId] = useState(null);

  const load = async () => {
    setError("");
    try {
      setCourses(await fetchMyCourses());
    } catch (err) {
      setError(err.message);
    }
  };
  useEffect(() => { load(); }, []);

  const create = async (fields) => {
    const saved = await createCourseApi(fields);
    await load();
    setCreating(false);
    setOpen({ id: saved.id, section: "lectures" });
    setMessage("Course saved. Now add its lectures, chapter by chapter.");
  };
  const edit = async (course, fields) => {
    await updateCourseApi(course.id, fields);
    await load();
    setOpen(null);
    setMessage("Changes saved. Send them to the admin when you are ready.");
  };
  const send = async (course) => {
    setSendingId(course.id);
    setError("");
    setMessage("");
    try {
      await submitCourseForApproval(course.id);
      await load();
      setOpen(null);
      setMessage(`"${course.title}" was sent to the admin.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingId(null);
    }
  };
  const toggle = (id, section) => {
    setMessage("");
    setOpen((prev) => (prev?.id === id && prev.section === section ? null : { id, section }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-black text-slate-900 dark:text-white">My Courses</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">A course goes on the website after the admin approves it.</p>
        </div>
        {!creating && (
          <button type="button" onClick={() => { setCreating(true); setMessage(""); }} className={PRIMARY_BUTTON}><Plus size={14} /> New course</button>
        )}
      </div>

      <p role="status" className={message ? SUCCESS_TEXT : "sr-only"}>{message}</p>
      {error && (
        <div role="alert" className={`flex flex-wrap items-center gap-3 ${ERROR_TEXT}`}>
          {error} {!courses && <button type="button" onClick={load} className={SECONDARY_BUTTON}>Try again</button>}
        </div>
      )}

      {creating && (
        <section aria-label="New course" className={CARD}>
          <h3 className="text-base font-bold text-slate-900 dark:text-white mb-4">New course</h3>
          <CourseForm submitLabel="Save course" onSubmit={create} onCancel={() => setCreating(false)} />
        </section>
      )}

      {!courses ? !error && <p className="text-sm text-slate-500 dark:text-slate-400">Loading your courses...</p>
        : courses.length === 0 && !creating && <p className={`${CARD} text-sm text-slate-600 dark:text-slate-400`}>You have no courses yet. Press "New course" to make your first one.</p>}

      {courses?.map((course) => {
        const state = STATES[course.state];
        const canSend = ["DRAFT", "REJECTED"].includes(course.state);
        const locked = course.state === "PENDING";
        const section = open?.id === course.id ? open.section : null;
        const tab = (name, text) => (
          <button type="button" aria-expanded={section === name} onClick={() => toggle(course.id, name)} className={SECONDARY_BUTTON}>{text}</button>
        );
        return (
          <article key={course.id} className={CARD}>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${course.live ? GREEN : GREY}`}>{course.live ? "On the website" : "Not on the website"}</span>
              {!(course.live && course.state === "APPROVED") && <span className={`px-2.5 py-0.5 rounded-full border text-xs font-bold ${state.tone}`}>{course.state === "APPROVED" ? "Hidden by admin" : state.label}</span>}
            </div>
            <div className="mt-2 flex items-start gap-4">
              {course.thumbnailUrl && <img src={course.thumbnailUrl} alt="" className="w-24 aspect-[16/9] shrink-0 rounded-lg object-contain bg-slate-100 dark:bg-slate-800" />}
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-white break-words">{course.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400">{[rupees(course.price), course.category, course.duration].filter(Boolean).join(" · ")}</p>
              </div>
            </div>
            {course.state !== "APPROVED" && <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">{course.live ? state.live : state.fresh}</p>}
            {course.state === "REJECTED" && course.reviewNote && (
              <p className="mt-2 text-sm font-semibold text-red-700 dark:text-red-300 whitespace-pre-line">Admin's reason: {course.reviewNote}</p>
            )}

            {canSend && course.checklist && <Checklist items={course.checklist} onOpen={(name) => { setMessage(""); setOpen({ id: course.id, section: name }); }} />}

            <div className="mt-4 flex flex-wrap gap-2">
              {!locked && tab("details", "Edit details")}
              {!locked && tab("lectures", `Lectures (${course.videos?.length || 0})`)}
              {tab("notes", "Notes")}
              <a href={`/courses/${course.id}/preview`} target="_blank" rel="opener" className={SECONDARY_BUTTON}><Eye size={14} /> Preview</a>
              {canSend && (
                <button type="button" disabled={sendingId === course.id || !course.videos?.length || course.checklist?.some((item) => !item.done)} onClick={() => send(course)} className={PRIMARY_BUTTON}>
                  <Send size={14} /> {sendingId === course.id ? "Sending..." : "Send to admin"}
                </button>
              )}
            </div>

            {section && (
              <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
                {section === "details" && <CourseForm course={course} submitLabel="Save changes" onSubmit={(fields) => edit(course, fields)} onCancel={() => setOpen(null)} />}
                {section === "lectures" && (
                  <CourseLectures
                    course={course}
                    // The public course page still has the old lectures until the admin approves
                    loadLectures={async () => (await fetchMyCourses()).find((c) => c.id === course.id)?.videos || []}
                    onSaved={load}
                  />
                )}
                {section === "notes" && <CourseNotes course={course} />}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
