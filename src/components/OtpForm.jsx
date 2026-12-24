"use client";
import { useEffect, useRef, useState } from "react";
import { AlertCircle, ShieldCheck } from "lucide-react";

const LENGTH = 6;
const RESEND_SECONDS = 60;

/**
 * Enter-the-code step shared by signup, OTP login and password reset.
 * onVerify(code) and onResend() resolve to { success, message }.
 * Extra fields for the same form, such as a new password, go in as children.
 */
export default function OtpForm({ email, notice, submitLabel, onVerify, onResend, onChangeEmail, children }) {
  const [digits, setDigits] = useState(Array(LENGTH).fill(""));
  const [message, setMessage] = useState(notice);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [wait, setWait] = useState(RESEND_SECONDS);
  const inputs = useRef([]);

  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  // Takes one typed digit, or a whole pasted or auto-filled code
  const enter = (index, value) => {
    const typed = value.replace(/\D/g, "");
    if (value && !typed) return;
    // Typing over a filled box gives two digits: keep only the new one
    const added = typed.length === 2 && digits[index] ? typed.replace(digits[index], "") : typed;
    const start = added.length >= LENGTH ? 0 : index;
    const next = [...digits];
    if (added) [...added].slice(0, LENGTH - start).forEach((d, i) => { next[start + i] = d; });
    else next[index] = "";
    if (added) inputs.current[Math.min(start + added.length, LENGTH - 1)]?.focus();
    setDigits(next);
    setError("");
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) inputs.current[index - 1]?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const code = digits.join("");
    if (code.length < LENGTH) {
      setError("Enter the complete 6-digit code.");
      return;
    }
    setBusy("verify");
    setError("");
    const res = await onVerify(code);
    setBusy("");
    if (!res.success) setError(res.message);
  };

  const handleResend = async () => {
    setBusy("resend");
    setError("");
    const res = await onResend();
    setBusy("");
    if (!res.success) {
      setError(res.message);
      if (res.retryAfterSeconds) setWait(res.retryAfterSeconds);
      return;
    }
    setDigits(Array(LENGTH).fill(""));
    setMessage(res.message);
    setWait(RESEND_SECONDS);
    inputs.current[0]?.focus();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
        <p role="status" className="break-words">{message}</p>
        <p className="flex items-center justify-between gap-2">
          <strong className="min-w-0 break-all">{email}</strong>
          <button type="button" onClick={onChangeEmail} className="shrink-0 text-red-600 dark:text-red-400 font-bold hover:underline">
            Change email
          </button>
        </p>
      </div>

      <div role="group" aria-label="6-digit code" className="grid grid-cols-6 gap-2">
        {digits.map((digit, idx) => (
          <input
            key={idx}
            ref={(el) => {
              inputs.current[idx] = el;
            }}
            type="text"
            inputMode="numeric"
            autoComplete={idx === 0 ? "one-time-code" : "off"}
            aria-label={`Code digit ${idx + 1}`}
            value={digit}
            onChange={(e) => enter(idx, e.target.value)}
            onKeyDown={(e) => handleKeyDown(idx, e)}
            className="w-full h-12 text-center text-lg font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-red-500 outline-none"
          />
        ))}
      </div>

      {children}

      {error && (
        <p role="alert" className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={Boolean(busy)}
        className="w-full flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition"
      >
        <ShieldCheck size={16} />
        <span>{busy === "verify" ? "Checking..." : submitLabel}</span>
      </button>

      <p className="text-center text-xs font-medium text-slate-500 dark:text-slate-400">
        Did not get the code?{" "}
        {wait > 0 ? (
          <span>Send again in {wait > 120 ? `${Math.ceil(wait / 60)} minutes` : `${wait}s`}</span>
        ) : (
          <button type="button" onClick={handleResend} disabled={Boolean(busy)} className="font-bold text-[#991b1b] dark:text-red-400 hover:underline disabled:opacity-60">
            {busy === "resend" ? "Sending..." : "Send again"}
          </button>
        )}
      </p>
    </form>
  );
}
