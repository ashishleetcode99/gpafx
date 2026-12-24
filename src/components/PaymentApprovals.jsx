"use client";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, Check, RefreshCw, X } from "lucide-react";
import { fetchAllEnrollments, updateEnrollmentStatus } from "@/api/apiClient";
import { rupees } from "@/utils/courses";

const FILTERS = [
  { id: "PENDING", label: "Pending", empty: "No payments are waiting for approval." },
  { id: "APPROVED", label: "Approved", empty: "No approved payments yet." },
  { id: "REJECTED", label: "Rejected", empty: "No rejected payments." },
];
const REJECT_REASON = "UTR number was not found in our bank statement. Please check it and submit again.";

const when = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "-";
// The screenshot comes from a student, so only ever render it as an inline image.
const isImage = (url) => typeof url === "string" && url.startsWith("data:image/");

export default function PaymentApprovals() {
  const [filter, setFilter] = useState("PENDING");
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState("");
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);
  // The payment being decided: { id, status, notes }
  const [decision, setDecision] = useState(null);
  const mounted = useRef(true);

  const load = async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const list = await fetchAllEnrollments();
      // Direct enrolments made by staff have no UTR and nothing to verify
      if (mounted.current) setPayments(list.filter((p) => p.utrNumber || p.couponCode || p.status === "PENDING"));
    } catch (err) {
      console.error("Could not load payments:", err);
      if (mounted.current) setLoadError(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  };

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, []);

  const saveDecision = async (e) => {
    e.preventDefault();
    const { id, status, notes } = decision;
    setBusyId(id);
    setActionError("");
    setMessage("");
    const res = await updateEnrollmentStatus(id, status, notes.trim());
    if (!mounted.current) return;
    setBusyId(null);
    if (!res?.success) {
      setActionError(res?.message || "The decision was not saved. Please try again.");
      return;
    }
    setPayments((prev) => prev.map((p) => (p.id === id ? { ...p, ...res.data } : p)));
    setMessage(`${res.data.studentName || "Student"}: payment ${status === "APPROVED" ? "approved, course unlocked" : "rejected"}.`);
    setDecision(null);
  };

  const shown = payments
    .filter((p) => p.status === filter)
    .sort((a, b) => new Date(b.enrolledAt) - new Date(a.enrolledAt));
  const usesOfUtr = (utr) => payments.filter((p) => p.utrNumber && p.utrNumber === utr).length;

  return (
    <section aria-labelledby="payment-approvals-title" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="payment-approvals-title" className="text-lg font-bold text-slate-900 dark:text-white">Payment approvals</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Match the UTR and amount with your bank statement before you approve.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter payments by status">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => { setFilter(f.id); setDecision(null); setActionError(""); }}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${filter === f.id
              ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900"
              : "border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"}`}
          >
            {f.label}
            {!loading && !loadError && ` (${payments.filter((p) => p.status === f.id).length})`}
          </button>
        ))}
      </div>

      <p role="status" className={message ? "mt-4 text-sm font-semibold text-emerald-700 dark:text-emerald-400" : "sr-only"}>{message}</p>

      {loadError ? (
        <div role="alert" className="mt-4 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          Payments could not be loaded. Check that the API is running, then press Refresh.
        </div>
      ) : loading ? (
        <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">Loading payments...</p>
      ) : shown.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500 dark:text-slate-400">{FILTERS.find((f) => f.id === filter).empty}</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {shown.map((p) => {
            const deciding = decision?.id === p.id;
            const busy = busyId === p.id;
            const noteId = `payment-note-${p.id}`;
            return (
              <li key={p.id} className="py-5">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="flex-1 min-w-0 text-sm text-slate-700 dark:text-slate-300 space-y-1">
                    <p className="font-bold text-slate-900 dark:text-white">{p.studentName || "Name not given"}</p>
                    <p className="text-xs break-words">{[p.studentEmail, p.studentPhone].filter(Boolean).join(" · ")}</p>
                    <p>{p.courseTitle} · <span className="font-bold">{rupees(p.amount)}</span></p>
                    {p.couponCode && <p className="text-xs">Price {rupees(p.listPrice)}, coupon {p.couponCode} took off {rupees(p.discount)}</p>}
                    <p className="font-mono break-all">UTR: {p.utrNumber || (p.amount === 0 ? "not needed" : "not given")}</p>
                    {usesOfUtr(p.utrNumber) > 1 && (
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                        <AlertCircle className="w-4 h-4 shrink-0" /> This UTR is used on more than one payment
                      </p>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Submitted {when(p.enrolledAt)}
                      {p.status !== "PENDING" && p.verifiedAt && ` · Decided ${when(p.verifiedAt)}`}
                    </p>
                    {p.status === "REJECTED" && p.notes && <p className="text-xs">Reason: {p.notes}</p>}
                  </div>

                  {isImage(p.screenshotUrl) ? (
                    <details className="sm:w-48 text-xs text-slate-600 dark:text-slate-400">
                      <summary className="cursor-pointer font-semibold py-2">Payment screenshot</summary>
                      <img src={p.screenshotUrl} alt={`Payment screenshot from ${p.studentName || "student"}`} className="mt-2 w-full rounded-lg border border-slate-200 dark:border-slate-700" />
                    </details>
                  ) : (
                    <p className="sm:w-48 text-xs text-slate-500 dark:text-slate-400 py-2">No screenshot</p>
                  )}

                  {p.status === "PENDING" && !deciding && (
                    <div className="flex sm:flex-col gap-2">
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => { setActionError(""); setDecision({ id: p.id, status: "APPROVED", notes: "" }); }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold disabled:opacity-60 transition"
                      >
                        <Check className="w-4 h-4" /> Approve
                      </button>
                      <button
                        type="button"
                        disabled={Boolean(busyId)}
                        onClick={() => { setActionError(""); setDecision({ id: p.id, status: "REJECTED", notes: REJECT_REASON }); }}
                        className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-bold disabled:opacity-60 transition"
                      >
                        <X className="w-4 h-4" /> Reject
                      </button>
                    </div>
                  )}
                </div>

                {deciding && (
                  <form onSubmit={saveDecision} className="mt-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    {decision.status === "APPROVED" ? (
                      <p className="text-sm text-slate-800 dark:text-slate-200">
                        {p.amount === 0
                          ? `The coupon ${p.couponCode} makes this course free. Approving opens it for this student.`
                          : `Have you received ${rupees(p.amount)} with UTR ${p.utrNumber}? Approving opens the course for this student.`}
                      </p>
                    ) : (
                      <>
                        <label htmlFor={noteId} className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Reason (the student will see this)
                        </label>
                        <textarea
                          id={noteId}
                          rows={2}
                          required
                          autoFocus
                          value={decision.notes}
                          onChange={(e) => setDecision((prev) => ({ ...prev, notes: e.target.value }))}
                          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                        />
                      </>
                    )}
                    {actionError && <p role="alert" className="mt-2 text-sm text-red-700 dark:text-red-400">{actionError}</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="submit"
                        disabled={busy}
                        className={`px-4 py-2.5 rounded-xl text-white text-xs font-bold disabled:opacity-60 transition ${decision.status === "APPROVED" ? "bg-emerald-700 hover:bg-emerald-800" : "bg-red-700 hover:bg-red-800"}`}
                      >
                        {busy ? "Saving..." : decision.status === "APPROVED" ? "Yes, approve" : "Reject payment"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => setDecision(null)}
                        className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 disabled:opacity-60"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
