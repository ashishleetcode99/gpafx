import { useEffect, useRef, useState } from "react";
import { createTestimonial, deleteTestimonial, fetchTestimonials, updateTestimonial } from "@/api/apiClient";
import { CARD, ERROR_TEXT, INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON, SUCCESS_TEXT } from "@/utils/formStyles";

const EMPTY = { name: "", role: "", quote: "" };

/** Admin page to add, edit and delete the student reviews on the homepage. */
export default function AdminTestimonials() {
  const [testimonials, setTestimonials] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null); // waiting for "Yes, delete"
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const nameRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetchTestimonials().then(
      (list) => { if (active) setTestimonials(list); },
      (err) => { if (active) setError(err.message); },
    );
    return () => { active = false; };
  }, []);

  const run = async (action) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const openForm = (testimonial) => {
    setForm(testimonial ? { name: testimonial.name, role: testimonial.role, quote: testimonial.quote } : EMPTY);
    setEditingId(testimonial?.id || null);
    setDeletingId(null);
    setError("");
    setMessage("");
  };
  const edit = (testimonial) => {
    openForm(testimonial);
    nameRef.current?.focus();
  };
  const save = (e) => {
    e.preventDefault();
    run(async () => {
      if (editingId) {
        const saved = await updateTestimonial(editingId, form);
        setTestimonials((prev) => prev.map((t) => (t.id === saved.id ? saved : t)));
      } else {
        const saved = await createTestimonial(form);
        setTestimonials((prev) => [saved, ...prev]);
      }
      openForm(null);
      setMessage(`Saved. ${form.name.trim()}'s testimonial is on the homepage now.`);
    });
  };
  const remove = (testimonial) => run(async () => {
    await deleteTestimonial(testimonial.id);
    setTestimonials((prev) => prev.filter((t) => t.id !== testimonial.id));
    if (editingId === testimonial.id) openForm(null);
    setDeletingId(null);
    setMessage(`${testimonial.name}'s testimonial was deleted from the homepage.`);
  });
  const field = (name) => ({
    id: `testimonial-${name}`,
    required: true,
    value: form[name],
    onChange: (e) => setForm((prev) => ({ ...prev, [name]: e.target.value })),
    className: INPUT,
  });

  if (!testimonials) {
    return error ? <p role="alert" className={ERROR_TEXT}>{error}</p> : <p className="text-sm text-slate-500 dark:text-slate-400">Loading testimonials...</p>;
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="testimonial-form-title" className={CARD}>
        <h2 id="testimonial-form-title" className="text-lg font-bold text-slate-900 dark:text-white">{editingId ? "Edit testimonial" : "Add testimonial"}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">Shown on the homepage under &ldquo;Real student success stories&rdquo;.</p>
        <form onSubmit={save} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="testimonial-name" className={LABEL}>Student name</label>
              <input ref={nameRef} type="text" maxLength={60} autoComplete="off" {...field("name")} />
            </div>
            <div>
              <label htmlFor="testimonial-role" className={LABEL}>Exam or result</label>
              <input type="text" maxLength={80} autoComplete="off" placeholder="SBI PO 2024 Selectee" {...field("role")} />
            </div>
          </div>
          <div>
            <label htmlFor="testimonial-quote" className={LABEL}>Review</label>
            <textarea rows={4} maxLength={600} {...field("quote")} />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{form.quote.length} of 600 characters</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>{busy ? "Saving..." : editingId ? "Save changes" : "Add testimonial"}</button>
            {editingId && <button type="button" disabled={busy} onClick={() => openForm(null)} className={SECONDARY_BUTTON}>Cancel</button>}
          </div>
        </form>
        {error && <p role="alert" className={`mt-4 ${ERROR_TEXT}`}>{error}</p>}
        <p role="status" className={message ? `mt-4 ${SUCCESS_TEXT}` : "sr-only"}>{message}</p>
      </section>

      <section aria-labelledby="testimonials-title" className={CARD}>
        <h2 id="testimonials-title" className="text-lg font-bold text-slate-900 dark:text-white">On the homepage ({testimonials.length})</h2>
        {testimonials.length === 0 && (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">No testimonials yet. The section stays hidden on the homepage until you add one.</p>
        )}
        <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
          {testimonials.map((testimonial) => (
            <li key={testimonial.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0 text-sm text-slate-600 dark:text-slate-400 break-words">
                <p className="font-bold text-slate-900 dark:text-white">{testimonial.name}</p>
                <p>{testimonial.role}</p>
                <p className="mt-1 text-slate-700 dark:text-slate-300">{testimonial.quote}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                {deletingId === testimonial.id ? (
                  <>
                    <button type="button" autoFocus disabled={busy} onClick={() => remove(testimonial)} aria-label={`Yes, delete ${testimonial.name}'s testimonial`} className={PRIMARY_BUTTON}>Yes, delete</button>
                    <button type="button" disabled={busy} onClick={() => setDeletingId(null)} className={SECONDARY_BUTTON}>Keep</button>
                  </>
                ) : (
                  <>
                    <button type="button" disabled={busy} onClick={() => edit(testimonial)} aria-label={`Edit ${testimonial.name}'s testimonial`} className={SECONDARY_BUTTON}>Edit</button>
                    <button type="button" disabled={busy} onClick={() => setDeletingId(testimonial.id)} aria-label={`Delete ${testimonial.name}'s testimonial`} className={SECONDARY_BUTTON}>Delete</button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
