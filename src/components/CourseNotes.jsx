import { useEffect, useId, useState } from "react";
import { ExternalLink, Trash2 } from "lucide-react";
import { createNote, deleteNote, fetchCourseMaterials } from "@/api/apiClient";
import { ERROR_TEXT, INPUT, LABEL, PRIMARY_BUTTON } from "@/utils/formStyles";

const EMPTY = { title: "", fileUrl: "" };

/** Lets a teacher add and delete the notes of one course. Notes are links, for example to a PDF on Google Drive. */
export default function CourseNotes({ course }) {
  const id = useId();
  const [notes, setNotes] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchCourseMaterials(course.id).then(
      (material) => { if (active) setNotes(material.notes); },
      (err) => { if (active) setError(err.message); },
    );
    return () => { active = false; };
  }, [course.id]);

  const run = async (action) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const add = (e) => {
    e.preventDefault();
    run(async () => {
      const saved = await createNote({ ...form, subject: course.title, category: course.category, courseId: course.id });
      setNotes((prev) => [saved, ...prev]);
      setForm(EMPTY);
    });
  };
  const remove = (note) => {
    if (!window.confirm(`Delete the note "${note.title}"?`)) return;
    run(async () => {
      await deleteNote(note.id);
      setNotes((prev) => prev.filter((n) => n.id !== note.id));
    });
  };

  return (
    <div className="space-y-3">
      {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
      {!notes ? !error && <p className="text-sm text-slate-500 dark:text-slate-400">Loading notes...</p> : (
        <>
          {notes.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-400">No notes yet.</p>}
          <ul className="divide-y divide-slate-200 dark:divide-slate-800">
            {notes.map((note) => (
              <li key={note.id} className="py-2 flex items-center gap-2">
                <a href={note.fileUrl} target="_blank" rel="noreferrer" className="flex-1 min-w-0 min-h-11 inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white hover:underline">
                  <span className="break-words min-w-0">{note.title}</span> <ExternalLink size={14} className="shrink-0" />
                </a>
                <button type="button" disabled={busy} onClick={() => remove(note)} aria-label={`Delete "${note.title}"`} className="w-11 h-11 inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition">
                  <Trash2 size={16} />
                </button>
              </li>
            ))}
          </ul>
          <form onSubmit={add} className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="flex-1">
              <label htmlFor={`${id}-title`} className={LABEL}>Note title</label>
              <input id={`${id}-title`} type="text" required maxLength={200} value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} className={INPUT} />
            </div>
            <div className="flex-1">
              <label htmlFor={`${id}-url`} className={LABEL}>Link to the file (Google Drive or PDF)</label>
              <input id={`${id}-url`} type="url" required pattern="https://.+" title="The link must start with https://" placeholder="https://" value={form.fileUrl} onChange={(e) => setForm((p) => ({ ...p, fileUrl: e.target.value }))} className={INPUT} />
            </div>
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>{busy ? "Saving..." : "Add note"}</button>
          </form>
        </>
      )}
    </div>
  );
}
