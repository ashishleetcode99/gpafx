import { useId, useState } from "react";
import { CourseLevel, ExamCategory } from "@/utils/types";
import PhotoField from "@/components/PhotoField";
import { ERROR_TEXT, INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/utils/formStyles";

const toRupees = (paise) => (paise ? String(paise / 100) : "");
const toPaise = (rupees) => Math.round(Number(rupees) * 100);

/**
 * Title, price and other details of a course, for teachers and admins.
 * onSubmit gets the fields as the API takes them and throws when saving failed.
 */
export default function CourseForm({ course = {}, submitLabel, onSubmit, onCancel, children }) {
  const id = useId();
  const [form, setForm] = useState({
    title: course.title || "",
    category: course.category || ExamCategory.BANKING,
    level: course.level || CourseLevel.BEGINNER,
    price: toRupees(course.price),
    originalPrice: course.originalPrice > course.price ? toRupees(course.originalPrice) : "",
    duration: course.duration || "",
    description: course.description || "",
    highlights: (course.highlights || []).join("\n"),
  });
  const [photo, setPhoto] = useState(course.thumbnailUrl || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const field = (name) => ({
    id: `${id}-${name}`,
    value: form[name],
    onChange: (e) => setForm((prev) => ({ ...prev, [name]: e.target.value })),
    className: INPUT,
  });
  const label = (name, text) => <label htmlFor={`${id}-${name}`} className={LABEL}>{text}</label>;
  // Older courses use category names that are not in the list
  const categories = [...new Set([...Object.values(ExamCategory), form.category])];

  // The browser's own hint disappears quickly and can sit under the top bar on phones, so the button also lists every field to fix
  const listProblems = (e) => {
    const names = [...e.currentTarget.form.querySelectorAll("input:invalid, select:invalid, textarea:invalid")].map((el) => el.labels[0]?.textContent);
    setError(names.length ? `Not saved yet. Fill in or correct: ${names.join(", ")}.` : "");
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const price = toPaise(form.price);
      await onSubmit({
        ...form,
        price,
        originalPrice: form.originalPrice ? toPaise(form.originalPrice) : price,
        highlights: form.highlights.split("\n"),
        ...(photo !== (course.thumbnailUrl || "") && { thumbnailUrl: photo }),
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      <div>
        {label("title", "Course title")}
        <input type="text" required maxLength={200} {...field("title")} />
      </div>
      <PhotoField value={photo} onChange={setPhoto} />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          {label("category", "Category")}
          <select {...field("category")}>{categories.map((c) => <option key={c}>{c}</option>)}</select>
        </div>
        <div>
          {label("level", "Level")}
          <select {...field("level")}>{Object.values(CourseLevel).map((l) => <option key={l}>{l}</option>)}</select>
        </div>
        <div>
          {label("price", "Price (₹)")}
          <input type="number" required min={1} max={1000000} step={1} inputMode="numeric" {...field("price")} />
        </div>
        <div>
          {label("originalPrice", "Price before discount (₹, optional)")}
          <input type="number" min={1} max={1000000} step={1} inputMode="numeric" {...field("originalPrice")} />
        </div>
      </div>
      <div>
        {label("duration", "Duration")}
        <input type="text" required maxLength={100} placeholder="8 Weeks (32 Lectures)" {...field("duration")} />
      </div>
      <div>
        {label("description", "Description")}
        <textarea rows={4} required maxLength={5000} {...field("description")} />
      </div>
      <div>
        {label("highlights", "What students will learn (one point per line)")}
        <textarea rows={3} {...field("highlights")} />
      </div>
      {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} onClick={listProblems} className={PRIMARY_BUTTON}>{saving ? "Saving..." : submitLabel}</button>
        {onCancel && <button type="button" disabled={saving} onClick={onCancel} className={SECONDARY_BUTTON}>Cancel</button>}
      </div>
    </form>
  );
}
