"use client";
import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { fetchContactMessages, fetchJobApplications, fetchResume } from "@/api/apiClient";

const when = (iso) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "-";

function InboxSection({ title, hint, empty, load, renderItem }) {
  // status: "loading" | "ready" | "error"
  const [state, setState] = useState({ status: "loading", items: [] });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    setState((prev) => ({ ...prev, status: "loading" }));
    load()
      .then((items) => { if (active) setState({ status: "ready", items: items || [] }); })
      .catch((err) => { if (active) setState({ status: "error", items: [], message: err.message }); });
    return () => { active = false; };
  }, [load, attempt]);

  const loading = state.status === "loading";
  return (
    <section aria-label={title} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {title}{state.status === "ready" && ` (${state.items.length})`}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>
        </div>
        <button
          type="button"
          onClick={() => setAttempt((n) => n + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {state.status === "error" ? (
        <p role="alert" className="mt-4 p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm text-red-700 dark:text-red-300">
          {state.message}
        </p>
      ) : state.items.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{loading ? "Loading..." : empty}</p>
      ) : (
        <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
          {state.items.map((item) => (
            <li key={item.id} className="py-4 text-sm text-slate-700 dark:text-slate-300">{renderItem(item)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ResumeButton({ application }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const download = async () => {
    setBusy(true);
    setError("");
    try {
      const url = URL.createObjectURL(await fetchResume(application.id));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${application.name.replace(/[^A-Za-z]+/g, "-")}-resume.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={download}
        disabled={busy}
        aria-label={`Download resume of ${application.name}`}
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition"
      >
        <Download className="w-4 h-4" /> {busy ? "Downloading..." : "Resume"}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-400">{error}</p>}
    </div>
  );
}

export default function AdminInbox() {
  return (
    <div className="mt-6 space-y-6">
      <InboxSection
        title="Contact messages"
        hint="Sent from the Contact page."
        empty="No messages yet."
        load={fetchContactMessages}
        renderItem={(m) => (
          <>
            <p className="font-bold text-slate-900 dark:text-white">{m.name}</p>
            <p className="text-xs break-words">
              <a href={`mailto:${m.email}`} className="underline">{m.email}</a>
              {m.phone && ` · ${m.phone}`} · {when(m.receivedAt)}
            </p>
            <p className="mt-2 whitespace-pre-line break-words">{m.message}</p>
          </>
        )}
      />
      <InboxSection
        title="Job applications"
        hint="Sent from the Careers page. Resumes are visible to admins only."
        empty="No applications yet."
        load={fetchJobApplications}
        renderItem={(a) => (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold text-slate-900 dark:text-white">{a.name}</p>
              <p className="text-xs">{a.mobile} · {when(a.receivedAt)}</p>
              <p className="mt-1">{a.designation} · {a.department} · {a.campus}</p>
            </div>
            <ResumeButton application={a} />
          </div>
        )}
      />
    </div>
  );
}
