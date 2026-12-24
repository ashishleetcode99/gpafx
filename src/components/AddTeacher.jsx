import { useState } from "react";
import { Copy, Plus, RefreshCw } from "lucide-react";
import { createTeacher } from "@/api/apiClient";
import { CARD, ERROR_TEXT, INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/utils/formStyles";

// Without letters and digits that look alike, because this is often read out on the phone
const LETTERS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
const makePassword = () => Array.from(crypto.getRandomValues(new Uint32Array(12)), (n) => LETTERS[n % LETTERS.length]).join("");
const emptyForm = () => ({ name: "", email: "", phone: "", password: makePassword() });

/** Lets an admin make a teacher's login. The password is shown once, for the admin to pass on. */
export default function AddTeacher({ onAdded }) {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // The login just made: { name, details }
  const [added, setAdded] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");

  const field = (name) => ({
    id: `add-teacher-${name}`,
    value: form[name],
    onChange: (e) => setForm((prev) => ({ ...prev, [name]: e.target.value })),
    className: INPUT,
    autoComplete: "off",
  });
  const open = () => { setForm(emptyForm()); setAdded(null); setError(""); setCopyStatus(""); };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const teacher = await createTeacher(form);
      onAdded(teacher);
      setAdded({
        name: teacher.name,
        details: `Gyan Prapti Academy teacher login\nPage: ${window.location.origin}/login\nEmail: ${teacher.email}\nPassword: ${form.password}`,
      });
      setForm(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(added.details);
      setCopyStatus("Copied.");
    } catch (err) {
      console.error("Could not copy the login details:", err);
      setCopyStatus("Could not copy. Select the text above and copy it.");
    }
  };

  if (added) {
    return (
      <section aria-labelledby="teacher-added" className={`${CARD} space-y-3`}>
        <h2 id="teacher-added" className="text-base font-bold text-slate-900 dark:text-white">Login made for {added.name}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">Send these details to the teacher yourself. The password is shown only now.</p>
        <pre className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white whitespace-pre-wrap break-words">{added.details}</pre>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={copy} className={PRIMARY_BUTTON}><Copy size={14} /> Copy details</button>
          <button type="button" onClick={open} className={SECONDARY_BUTTON}><Plus size={14} /> Add another</button>
          <button type="button" onClick={() => setAdded(null)} className={SECONDARY_BUTTON}>Done</button>
          <p role="status" className="text-sm text-slate-700 dark:text-slate-300">{copyStatus}</p>
        </div>
      </section>
    );
  }
  if (!form) return <button type="button" onClick={open} className={PRIMARY_BUTTON}><Plus size={14} /> Add teacher</button>;

  return (
    <form onSubmit={submit} aria-labelledby="add-teacher-title" className={`${CARD} space-y-4`}>
      <h2 id="add-teacher-title" className="text-base font-bold text-slate-900 dark:text-white">Add a teacher</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="add-teacher-name" className={LABEL}>Full name</label>
          <input type="text" required maxLength={100} autoFocus {...field("name")} />
        </div>
        <div>
          <label htmlFor="add-teacher-phone" className={LABEL}>Phone (optional)</label>
          <input type="tel" maxLength={20} {...field("phone")} />
        </div>
        <div>
          <label htmlFor="add-teacher-email" className={LABEL}>Email (used to log in)</label>
          <input type="email" required maxLength={200} {...field("email")} />
        </div>
        <div>
          <label htmlFor="add-teacher-password" className={LABEL}>First password (at least 8 characters)</label>
          <div className="flex gap-2">
            <input type="text" required minLength={8} maxLength={100} spellCheck={false} {...field("password")} />
            <button type="button" onClick={() => setForm((prev) => ({ ...prev, password: makePassword() }))} aria-label="Make a new password" title="Make a new password" className={SECONDARY_BUTTON}><RefreshCw size={14} /></button>
          </div>
        </div>
      </div>
      {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className={PRIMARY_BUTTON}>{saving ? "Saving..." : "Make login"}</button>
        <button type="button" disabled={saving} onClick={() => setForm(null)} className={SECONDARY_BUTTON}>Cancel</button>
      </div>
    </form>
  );
}
