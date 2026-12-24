"use client";
import { useState } from "react";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import OtpForm from "@/components/OtpForm";
import { useAuth } from "@/context/AuthContext";
import { AlertCircle, ArrowRight, CheckCircle2, KeyRound } from "lucide-react";

const LABEL = "block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400";
const INPUT = "mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium";
const BUTTON = "w-full flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition";

export default function ForgotPasswordPage() {
  const { sendOtp, resetPassword } = useAuth();
  const [step, setStep] = useState("EMAIL"); // EMAIL, CODE, DONE
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSendCode = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setIsSubmitting(true);
    const res = await sendOtp(email.trim(), "reset");
    setIsSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.message);
      return;
    }
    setNotice(res.message);
    setStep("CODE");
  };

  const handleReset = async (code) => {
    if (password !== confirmPassword) return { success: false, message: "Passwords do not match." };
    const res = await resetPassword(email.trim(), code, password);
    if (res.success) {
      setNotice(res.message);
      setStep("DONE");
    }
    return res;
  };

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-[#edf4fc] via-[#f8fafc] to-[#fdf7f5] dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100 transition-colors duration-200">
      <Navbar />
      <main className="flex-1 flex items-center justify-center pt-28 pb-16 px-4 sm:px-6">
        <div className="w-full max-w-md rounded-[28px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-2xl shadow-slate-900/10 dark:shadow-black/50">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#07162c] dark:text-white">
            {step === "DONE" ? "Password changed" : "Forgot your password?"}
          </h1>

          {step === "EMAIL" && (
            <form onSubmit={handleSendCode} className="mt-2 space-y-5">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Enter the email of your account. We will send you a code to set a new password.
              </p>
              <div>
                <label htmlFor="forgot-email" className={LABEL}>Email Address</label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className={INPUT}
                />
              </div>
              {errorMsg && (
                <p role="alert" className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>{errorMsg}</span>
                </p>
              )}
              <button type="submit" disabled={isSubmitting} className={BUTTON}>
                <KeyRound size={16} />
                <span>{isSubmitting ? "Sending code..." : "Send Code"}</span>
                <ArrowRight size={16} />
              </button>
            </form>
          )}

          {step === "CODE" && (
            <div className="mt-6">
              <OtpForm
                email={email.trim()}
                notice={notice}
                submitLabel="Set New Password"
                onVerify={handleReset}
                onResend={() => sendOtp(email.trim(), "reset")}
                onChangeEmail={() => setStep("EMAIL")}
              >
                <div>
                  <label htmlFor="forgot-password" className={LABEL}>New Password</label>
                  <input
                    id="forgot-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Min 8 characters"
                    className={INPUT}
                  />
                </div>
                <div>
                  <label htmlFor="forgot-confirm" className={LABEL}>Confirm New Password</label>
                  <input
                    id="forgot-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className={INPUT}
                  />
                </div>
              </OtpForm>
            </div>
          )}

          {step === "DONE" ? (
            <div className="mt-4 space-y-5">
              <p role="status" className="flex items-center gap-2 text-sm font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 size={18} className="shrink-0" /> {notice}
              </p>
              <Link href="/login" className={BUTTON}>Sign in</Link>
            </div>
          ) : (
            <p className="mt-6 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
              Remember your password?{" "}
              <Link href="/login" className="font-bold text-[#991b1b] dark:text-red-400 hover:underline">Sign in</Link>
            </p>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
