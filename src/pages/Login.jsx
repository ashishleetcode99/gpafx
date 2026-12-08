"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, KeyRound, AlertCircle, CheckCircle2, ShieldCheck, Lock } from "lucide-react";

export default function LoginPage() {
  const { login, sendOtp, verifyOtpLogin } = useAuth();
  const [authMethod, setAuthMethod] = useState("PASSWORD");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // OTP State for Login
  const [otpStep, setOtpStep] = useState("ENTER_CONTACT");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [timer, setTimer] = useState(60);
  const [isSuccess, setIsSuccess] = useState(false);
  const inputRefs = useRef([]);

  useEffect(() => {
    let interval;
    if (authMethod === "OTP" && otpStep === "ENTER_OTP" && timer > 0) {
      interval = setInterval(() => setTimer((t) => t - 1), 1000);
    }
    return () => clearInterval(interval);
  }, [authMethod, otpStep, timer]);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim() || !password) {
      setErrorMsg("Please enter both email and password.");
      return;
    }
    setIsSubmitting(true);
    const res = await login(email.trim(), password);
    setIsSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.message || "Invalid email or password.");
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    if (!email.trim()) {
      setErrorMsg("Please enter your registered email address.");
      return;
    }
    setIsSubmitting(true);
    const res = await sendOtp(email.trim());
    setIsSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.message || "Failed to send verification code.");
      return;
    }
    setOtpDigits(["", "", "", "", "", ""]);
    setTimer(60);
    setOtpStep("ENTER_OTP");
  };

  const handleDigitChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;
    const newDigits = [...otpDigits];
    newDigits[index] = value.slice(-1);
    setOtpDigits(newDigits);
    setErrorMsg("");
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtpLogin = async (e) => {
    e.preventDefault();
    const entered = otpDigits.join("");
    if (entered.length < 6) {
      setErrorMsg("Please enter the complete 6-digit verification code.");
      return;
    }
    setIsSubmitting(true);
    setErrorMsg("");
    const res = await verifyOtpLogin(email.trim(), entered);
    setIsSubmitting(false);
    if (!res.success) {
      setErrorMsg(res.message || "Invalid or expired verification code.");
      return;
    }
    setIsSuccess(true);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#faf7f2] dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 relative">
      <Navbar />
      <main className="flex-1 flex flex-col justify-center pt-28 pb-20 px-4 sm:px-6 relative overflow-hidden">
        <div className="absolute inset-0 bg-grid-subtle opacity-60 pointer-events-none" />
        <div className="mx-auto w-full max-w-lg relative z-10">
          <div className="rounded-[32px] border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-7 sm:p-10 shadow-xl shadow-slate-200/50 dark:shadow-black/50">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <p className="text-xs uppercase tracking-[0.24em] text-[#991b1b] dark:text-red-400 font-extrabold whitespace-nowrap">
                GPA Portal Access
              </p>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-[11px] font-bold shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod("PASSWORD");
                    setErrorMsg("");
                  }}
                  className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                    authMethod === "PASSWORD"
                      ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  }`}
                >
                  Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod("OTP");
                    setOtpStep("ENTER_CONTACT");
                    setErrorMsg("");
                  }}
                  className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${
                    authMethod === "OTP"
                      ? "bg-[#991b1b] text-white shadow-xs"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
                  }`}
                >
                  OTP Login
                </button>
              </div>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              {authMethod === "PASSWORD" ? "Sign in to your account" : "OTP Verification Login"}
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 font-medium">
              {authMethod === "PASSWORD"
                ? "Enter your registered credentials to access your GPA portal."
                : "Sign in with a one-time verification code sent to your registered email."}
            </p>

            {errorMsg && (
              <div
                role="alert"
                className="mt-5 p-3.5 rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs font-semibold text-red-700 dark:text-red-300 flex items-center gap-2"
              >
                <AlertCircle size={16} className="shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {authMethod === "PASSWORD" ? (
              <form onSubmit={handlePasswordSubmit} className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Email Address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Password
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-red-600/25 transition"
                >
                  <Lock size={16} />
                  <span>{isSubmitting ? "Signing in..." : "Sign in"}</span>
                  <ArrowRight size={16} />
                </button>
              </form>
            ) : (
              <div className="mt-6">
                {otpStep === "ENTER_CONTACT" ? (
                  <form onSubmit={handleSendOtp} className="space-y-5">
                    <div>
                      <label
                        htmlFor="otp-email"
                        className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                      >
                        Registered Email
                      </label>
                      <input
                        id="otp-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="you@example.com"
                        className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-red-600/25 transition"
                    >
                      <KeyRound size={16} />
                      <span>{isSubmitting ? "Sending..." : "Send Verification Code"}</span>
                      <ArrowRight size={16} />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtpLogin} className="space-y-5">
                    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2">
                      <span>Code sent to <strong>{email}</strong></span>
                      <button
                        type="button"
                        onClick={() => setOtpStep("ENTER_CONTACT")}
                        className="text-red-600 font-bold hover:underline"
                      >
                        Change
                      </button>
                    </div>

                    <div className="grid grid-cols-6 gap-2">
                      {otpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={(el) => {
                            inputRefs.current[idx] = el;
                          }}
                          type="text"
                          inputMode="numeric"
                          maxLength={1}
                          aria-label={`OTP digit ${idx + 1}`}
                          value={digit}
                          onChange={(e) => handleDigitChange(idx, e.target.value)}
                          onKeyDown={(e) => handleKeyDown(idx, e)}
                          className="w-full h-12 text-center text-lg font-black rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:border-red-500 outline-none"
                        />
                      ))}
                    </div>

                    {isSuccess && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 size={16} /> Verified! Redirecting...
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-red-600/25 transition"
                    >
                      <ShieldCheck size={16} />
                      <span>{isSubmitting ? "Verifying..." : "Verify & Sign In"}</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="text-red-600 dark:text-red-400 font-bold hover:underline">
                Create a student account
              </Link>
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
