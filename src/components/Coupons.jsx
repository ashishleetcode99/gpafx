import { useEffect, useState } from "react";
import { createCoupon, fetchCoupons, fetchCourses, setCouponActive } from "@/api/apiClient";
import { rupees } from "@/utils/courses";
import { CARD, ERROR_TEXT, INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON, SUCCESS_TEXT } from "@/utils/formStyles";

const EMPTY = { code: "", type: "PERCENT", value: "", expiresOn: "", maxUses: "", courseIds: [] };
// Today in India, the earliest useful last date
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const formatDate = (date) => new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { dateStyle: "medium" });

/** Admin page to create coupon codes and switch them on or off. */
export default function Coupons() {
  const [coupons, setCoupons] = useState(null);
  const [courses, setCourses] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([fetchCoupons(), fetchCourses()]).then(
      ([couponList, courseList]) => {
        if (!active) return;
        setCoupons(couponList);
        setCourses(courseList);
      },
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
  const create = (e) => {
    e.preventDefault();
    run(async () => {
      const value = Number(form.value) * (form.type === "FLAT" ? 100 : 1); // rupees to paise
      const saved = await createCoupon({ ...form, value });
      setCoupons((prev) => [saved, ...prev]);
      setForm(EMPTY);
      setMessage(`Coupon ${saved.code} is ready to use.`);
    });
  };
  const toggle = (coupon) => run(async () => {
    const saved = await setCouponActive(coupon.id, !coupon.active);
    setCoupons((prev) => prev.map((c) => (c.id === saved.id ? saved : c)));
  });
  const field = (name) => ({
    id: `coupon-${name}`,
    value: form[name],
    onChange: (e) => setForm((prev) => ({ ...prev, [name]: e.target.value })),
    className: INPUT,
  });
  const pickCourse = (id, picked) =>
    setForm((prev) => ({ ...prev, courseIds: picked ? [...prev.courseIds, id] : prev.courseIds.filter((c) => c !== id) }));
  const courseNames = (coupon) =>
    coupon.courseIds.length ? coupon.courseIds.map((id) => courses.find((c) => c.id === id)?.title || "Deleted course").join(", ") : "All courses";

  if (!coupons) {
    return error ? <p role="alert" className={ERROR_TEXT}>{error}</p> : <p className="text-sm text-slate-500 dark:text-slate-400">Loading coupons...</p>;
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="new-coupon-title" className={CARD}>
        <h2 id="new-coupon-title" className="text-lg font-bold text-slate-900 dark:text-white">New coupon</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">Each student can use a coupon once.</p>
        <form onSubmit={create} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label htmlFor="coupon-code" className={LABEL}>Code</label>
              <input type="text" required pattern="[A-Za-z0-9]{3,20}" title="3 to 20 letters or numbers, without spaces" placeholder="DIWALI20" autoComplete="off" {...field("code")} className={`${INPUT} uppercase placeholder:normal-case`} />
            </div>
            <div>
              <label htmlFor="coupon-type" className={LABEL}>Discount type</label>
              <select {...field("type")}>
                <option value="PERCENT">Percent (%)</option>
                <option value="FLAT">Rupees (₹)</option>
              </select>
            </div>
            <div>
              <label htmlFor="coupon-value" className={LABEL}>{form.type === "PERCENT" ? "Discount in %" : "Discount in ₹"}</label>
              <input type="number" required min={1} max={form.type === "PERCENT" ? 100 : undefined} step={1} inputMode="numeric" {...field("value")} />
            </div>
            <div>
              <label htmlFor="coupon-expiresOn" className={LABEL}>Last date (optional)</label>
              <input type="date" min={today()} {...field("expiresOn")} />
            </div>
            <div>
              <label htmlFor="coupon-maxUses" className={LABEL}>How many students can use it (optional)</label>
              <input type="number" min={1} step={1} inputMode="numeric" {...field("maxUses")} />
            </div>
          </div>
          <fieldset>
            <legend className={LABEL}>Works for (pick none for all courses)</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              {courses.map((course) => (
                <label key={course.id} className="flex items-center gap-2 min-h-11 text-sm text-slate-700 dark:text-slate-300">
                  <input type="checkbox" className="w-4 h-4 shrink-0" checked={form.courseIds.includes(course.id)} onChange={(e) => pickCourse(course.id, e.target.checked)} />
                  {course.title}
                </label>
              ))}
            </div>
          </fieldset>
          {error && <p role="alert" className={ERROR_TEXT}>{error}</p>}
          <p role="status" className={message ? SUCCESS_TEXT : "sr-only"}>{message}</p>
          <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>{busy ? "Saving..." : "Create coupon"}</button>
        </form>
      </section>

      <section aria-labelledby="coupons-title" className={CARD}>
        <h2 id="coupons-title" className="text-lg font-bold text-slate-900 dark:text-white">Your coupons</h2>
        {coupons.length === 0 && <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">No coupons yet.</p>}
        <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
          {coupons.map((coupon) => (
            <li key={coupon.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 text-sm text-slate-600 dark:text-slate-400">
                <p className="font-bold text-slate-900 dark:text-white">
                  <span className="font-mono">{coupon.code}</span> · {coupon.type === "PERCENT" ? `${coupon.value}%` : rupees(coupon.value)} off
                </p>
                <p className="break-words">{courseNames(coupon)}</p>
                <p>
                  Used {coupon.uses}{coupon.maxUses ? ` of ${coupon.maxUses}` : ""} times
                  {coupon.expiresOn && ` · ${coupon.expiresOn < today() ? "Expired on" : "Works until"} ${formatDate(coupon.expiresOn)}`}
                </p>
              </div>
              <button type="button" disabled={busy} onClick={() => toggle(coupon)} aria-label={`Turn ${coupon.code} ${coupon.active ? "off" : "on"}`} className={SECONDARY_BUTTON}>
                {coupon.active ? "Turn off" : "Turn on"}
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
