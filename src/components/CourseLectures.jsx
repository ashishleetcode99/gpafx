import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { fetchCourseLectures, saveCourseLectures } from "@/api/apiClient";
import { getYouTubeId } from "@/utils/youtube";
import { chapterTitle, chaptersOf } from "@/utils/courses";
import { INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/utils/formStyles";

const EMPTY = { chapter: "", title: "", youtubeUrl: "", duration: "", isFree: false };
const ICON_BUTTON = "w-11 h-11 inline-flex items-center justify-center rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition";

function ChapterNameForm({ id, name, busy, onSubmit, onCancel }) {
  const [value, setValue] = useState(name);
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(value); }} className="flex flex-wrap items-end gap-2">
      <div className="flex-1 min-w-48">
        <label htmlFor={id} className={LABEL}>Chapter name</label>
        <input id={id} type="text" required maxLength={100} autoFocus value={value} onChange={(e) => setValue(e.target.value)} className={INPUT} />
      </div>
      <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>{busy ? "Saving..." : "Save name"}</button>
      <button type="button" disabled={busy} onClick={onCancel} className={SECONDARY_BUTTON}>Cancel</button>
    </form>
  );
}

function LectureForm({ id, initial, chapterNames, busy, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(initial);
  const [linkError, setLinkError] = useState("");
  const set = (field, value) => setForm((prev) => ({ ...prev, [field]: value }));

  const submit = (e) => {
    e.preventDefault();
    if (!getYouTubeId(form.youtubeUrl)) {
      setLinkError("Paste the link of one YouTube video, like https://youtu.be/... Channel and playlist links do not work here.");
      return;
    }
    onSubmit(form);
  };

  return (
    <form onSubmit={submit} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-3">
      <div>
        <label htmlFor={`${id}-chapter`} className={LABEL}>Chapter (optional: pick one or type a new name)</label>
        <input id={`${id}-chapter`} type="text" list={`${id}-chapters`} maxLength={100} placeholder="Chapter 1: Percentage" value={form.chapter} onChange={(e) => set("chapter", e.target.value)} className={INPUT} />
        <datalist id={`${id}-chapters`}>{chapterNames.map((name) => <option key={name} value={name} />)}</datalist>
      </div>
      <div>
        <label htmlFor={`${id}-title`} className={LABEL}>Lecture title</label>
        <input id={`${id}-title`} type="text" required maxLength={200} autoFocus value={form.title} onChange={(e) => set("title", e.target.value)} className={INPUT} />
      </div>
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex-1">
          <label htmlFor={`${id}-url`} className={LABEL}>YouTube video link</label>
          <input
            id={`${id}-url`}
            type="text"
            inputMode="url"
            required
            value={form.youtubeUrl}
            onChange={(e) => { set("youtubeUrl", e.target.value); setLinkError(""); }}
            aria-invalid={Boolean(linkError)}
            aria-describedby={linkError ? `${id}-url-error` : undefined}
            className={INPUT}
          />
        </div>
        <div className="sm:w-40">
          <label htmlFor={`${id}-duration`} className={LABEL}>Duration (optional)</label>
          <input
            id={`${id}-duration`}
            type="text"
            placeholder="45:30"
            pattern="\d{1,3}:[0-5]\d(:[0-5]\d)?"
            title="Write it like 45:30 or 1:05:00"
            value={form.duration}
            onChange={(e) => set("duration", e.target.value)}
            className={INPUT}
          />
        </div>
      </div>
      {linkError && <p id={`${id}-url-error`} role="alert" className="text-sm text-red-700 dark:text-red-400">{linkError}</p>}
      <label className="flex items-center gap-2 min-h-11 text-sm text-slate-700 dark:text-slate-300">
        <input type="checkbox" checked={form.isFree} onChange={(e) => set("isFree", e.target.checked)} className="w-4 h-4" />
        Free preview: anyone can watch without paying
      </label>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy} className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60 transition">
          {busy ? "Saving..." : submitLabel}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className={SECONDARY_BUTTON}>Cancel</button>
      </div>
    </form>
  );
}

/** Lets an admin or the course's teacher add, edit, order and delete its video lectures. */
export default function CourseLectures({ course, onSaved, loadLectures = () => fetchCourseLectures(course.id) }) {
  const [lectures, setLectures] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  // The open form: a lecture id, "new", or null
  const [editing, setEditing] = useState(null);
  const mounted = useRef(true);

  const load = async () => {
    setLoadError("");
    try {
      const list = await loadLectures();
      if (mounted.current) setLectures(list);
    } catch (err) {
      console.error("Could not load lectures:", err);
      if (mounted.current) setLoadError("Lectures could not be loaded. Check that the API is running, then try again.");
    }
  };

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [course.id]);

  const save = async (next, doneMessage) => {
    setBusy(true);
    setSaveError("");
    setMessage("");
    try {
      const saved = await saveCourseLectures(course.id, next);
      onSaved(saved);
      if (!mounted.current) return;
      setLectures(saved);
      setEditing(null);
      setMessage(doneMessage);
    } catch (err) {
      if (mounted.current) setSaveError(err.message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const chapters = chaptersOf(lectures || []);
  const chapterNames = chapters.map((chapter) => chapter.name).filter(Boolean);
  const openForm = (id) => { setEditing(id); setSaveError(""); setMessage(""); };
  const move = (from, to) => {
    const next = [...lectures];
    next.splice(to, 0, ...next.splice(from, 1));
    save(next, `"${lectures[from].title}" is now lecture ${to + 1}.`);
  };
  const moveChapter = (from, to) => {
    const next = [...chapters];
    next.splice(to, 0, ...next.splice(from, 1));
    save(next.flatMap((chapter) => chapter.lectures), `"${chapterTitle(chapters[from], chapters)}" moved.`);
  };
  const remove = (lecture) => {
    if (!window.confirm(`Delete the lecture "${lecture.title}"?`)) return;
    save(lectures.filter((l) => l.id !== lecture.id), `"${lecture.title}" deleted.`);
  };

  if (loadError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-red-700 dark:text-red-400">
        {loadError}
        <button type="button" onClick={load} className={SECONDARY_BUTTON}>Try again</button>
      </div>
    );
  }
  if (!lectures) return <p className="text-sm text-slate-500 dark:text-slate-400">Loading lectures...</p>;

  return (
    <div className="space-y-3">
      <p role="status" className={message ? "text-sm font-semibold text-emerald-700 dark:text-emerald-400" : "sr-only"}>{message}</p>
      {saveError && <p role="alert" className="text-sm text-red-700 dark:text-red-400">{saveError}</p>}

      {lectures.length === 0 && editing !== "new" && (
        <p className="text-sm text-slate-600 dark:text-slate-400">No lectures yet. Students see "Lectures not added yet" until you add one.</p>
      )}

      {chapters.map((chapter, c) => (
        <section key={chapter.name} aria-label={chapterTitle(chapter, chapters) || "Lectures"}>
          {chapterTitle(chapter, chapters) && (editing === `chapter-${c}` ? (
            <ChapterNameForm
              id={`chapter-${course.id}-${c}`}
              name={chapter.name}
              busy={busy}
              onSubmit={(name) => save(lectures.map((l) => ((l.chapter || "") === chapter.name ? { ...l, chapter: name } : l)), "Chapter name saved.")}
              onCancel={() => openForm(null)}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 pl-4 pr-1 py-1 rounded-xl bg-slate-100 dark:bg-slate-800/70">
              <h4 className="min-w-0 text-sm font-bold text-slate-900 dark:text-white break-words">{chapterTitle(chapter, chapters)}</h4>
              <div className="flex items-center">
                <button type="button" disabled={busy || c === 0} onClick={() => moveChapter(c, c - 1)} aria-label={`Move chapter "${chapterTitle(chapter, chapters)}" up`} title="Move chapter up" className={ICON_BUTTON}><ArrowUp size={16} /></button>
                <button type="button" disabled={busy || c === chapters.length - 1} onClick={() => moveChapter(c, c + 1)} aria-label={`Move chapter "${chapterTitle(chapter, chapters)}" down`} title="Move chapter down" className={ICON_BUTTON}><ArrowDown size={16} /></button>
                <button type="button" disabled={busy} onClick={() => openForm(`chapter-${c}`)} aria-label={`Rename chapter "${chapterTitle(chapter, chapters)}"`} title="Rename chapter" className={ICON_BUTTON}><Pencil size={16} /></button>
              </div>
            </div>
          ))}
          <ol className="divide-y divide-slate-200 dark:divide-slate-800">
            {chapter.lectures.map((lecture, i) => (
              <li key={lecture.id} className="py-3">
                {editing === lecture.id ? (
                  <LectureForm
                    id={`lecture-${course.id}-${lecture.id}`}
                    initial={{ ...EMPTY, ...lecture }}
                    chapterNames={chapterNames}
                    busy={busy}
                    submitLabel="Save lecture"
                    onSubmit={(form) => save(lectures.map((l) => (l.id === lecture.id ? form : l)), "Lecture saved.")}
                    onCancel={() => openForm(null)}
                  />
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white break-words">{lecture.index + 1}. {lecture.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">
                        {[lecture.duration, lecture.isFree ? "Free preview" : "Paid students only"].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <div className="flex items-center">
                      <a href={lecture.youtubeUrl} target="_blank" rel="noreferrer" aria-label={`Open "${lecture.title}" on YouTube`} title="Open on YouTube" className={ICON_BUTTON}><ExternalLink size={16} /></a>
                      <button type="button" disabled={busy || i === 0} onClick={() => move(lecture.index, lecture.index - 1)} aria-label={`Move "${lecture.title}" up`} title="Move up" className={ICON_BUTTON}><ArrowUp size={16} /></button>
                      <button type="button" disabled={busy || i === chapter.lectures.length - 1} onClick={() => move(lecture.index, lecture.index + 1)} aria-label={`Move "${lecture.title}" down`} title="Move down" className={ICON_BUTTON}><ArrowDown size={16} /></button>
                      <button type="button" disabled={busy} onClick={() => openForm(lecture.id)} aria-label={`Edit "${lecture.title}"`} title="Edit" className={ICON_BUTTON}><Pencil size={16} /></button>
                      <button type="button" disabled={busy} onClick={() => remove(lecture)} aria-label={`Delete "${lecture.title}"`} title="Delete" className={ICON_BUTTON}><Trash2 size={16} /></button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}

      {editing === "new" ? (
        <LectureForm
          id={`lecture-${course.id}-new`}
          initial={{ ...EMPTY, chapter: lectures.at(-1)?.chapter || "" }}
          chapterNames={chapterNames}
          busy={busy}
          submitLabel="Add lecture"
          onSubmit={(form) => save([...lectures, form], `"${form.title.trim()}" added.`)}
          onCancel={() => openForm(null)}
        />
      ) : (
        <button type="button" disabled={busy} onClick={() => openForm("new")} className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60 transition">
          <Plus size={14} /> Add lecture
        </button>
      )}
    </div>
  );
}
