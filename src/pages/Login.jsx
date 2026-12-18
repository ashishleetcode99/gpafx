"use client";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, KeyRound, AlertCircle, CheckCircle2, ShieldCheck, Lock, Mail, Eye, EyeOff, PlayCircle, BarChart3, Trophy, Users, GraduationCap, Smartphone } from "lucide-react";

export default function LoginPage() {
  const { login, sendOtp, verifyOtpLogin } = useAuth();
  const [authMethod, setAuthMethod] = useState("PASSWORD");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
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
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-[#edf4fc] via-[#f8fafc] to-[#fdf7f5] dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100 transition-colors duration-200 relative">
      <Navbar />
      <main className="flex-1 flex items-center pt-28 pb-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
        <div className="mx-auto w-full max-w-7xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center relative z-10">
          {/* Left Side: Brand & Student Visual */}
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            <div className="sm:col-span-7 space-y-6">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-slate-500 dark:text-slate-400">
                  YOUR GROWTH, OUR MISSION
                </p>
                <h1 className="mt-2 text-3xl sm:text-4xl lg:text-[42px] font-black tracking-tight text-[#07162c] dark:text-white leading-[1.12]">
                  Sign in to <br />
                  Gyan Prapti <span className="text-[#991b1b] dark:text-red-500">Academy</span>
                </h1>
                <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Access your courses, take mock tests, and continue your learning journey.
                </p>
              </div>

              {/* 4 Mini Feature Icons */}
              <div className="grid grid-cols-2 gap-3">
                {[
                  { icon: PlayCircle, label: "Learn Anywhere" },
                  { icon: BarChart3, label: "Track Progress" },
                  { icon: Trophy, label: "Take Mock Tests" },
                  { icon: Users, label: "Get Expert Guidance" },
                ].map((feat) => {
                  const Icon = feat.icon;
                  return (
                    <div
                      key={feat.label}
                      className="flex items-center gap-2.5 p-3 rounded-2xl bg-white/90 dark:bg-slate-900/80 border border-slate-200/80 dark:border-slate-800 shadow-xs"
                    >
                      <div className="w-8 h-8 rounded-xl bg-[#072167]/10 dark:bg-blue-500/15 text-[#072167] dark:text-blue-400 flex items-center justify-center shrink-0">
                        <Icon size={16} />
                      </div>
                      <span className="text-xs font-bold text-slate-700 dark:text-slate-200 leading-tight">
                        {feat.label}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="pt-1">
                <p className="font-serif italic text-xl font-bold text-[#07162c] dark:text-white">
                  Dream Big... <span className="text-[#991b1b] dark:text-red-400">Achieve Bigger...</span>
                </p>
              </div>
            </div>

            {/* Tall, well-proportioned Student Portrait */}
            <div className="hidden sm:block sm:col-span-5 h-[380px] rounded-[28px] overflow-hidden border-2 border-white dark:border-slate-800 shadow-xl bg-[#edf4fc]">
              <img
                src="/images/hero-campus.png"
                alt="Gyan Prapti Academy Student"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>

          {/* Right Side: Login Card */}
          <div className="lg:col-span-5">
            <div className="rounded-[28px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl shadow-slate-900/10 dark:shadow-black/50">
              {/* Top Segmented Tabs matching reference */}
              <div className="grid grid-cols-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod("PASSWORD");
                    setErrorMsg("");
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-xs font-bold transition ${
                    authMethod === "PASSWORD"
                      ? "bg-[#07162c] text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  <Lock size={14} /> Password Login
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod("OTP");
                    setOtpStep("ENTER_CONTACT");
                    setErrorMsg("");
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-2xl text-xs font-bold transition ${
                    authMethod === "OTP"
                      ? "bg-[#07162c] text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:text-slate-900"
                  }`}
                >
                  <Smartphone size={14} /> OTP Login
                </button>
              </div>

              <div className="p-6 sm:p-8">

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

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">OR</span>
                <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              </div>

              <Link
                href="/register"
                className="w-full py-3 rounded-full border border-slate-200 dark:border-slate-700 hover:border-[#072167] dark:hover:border-blue-500 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <GraduationCap size={16} className="text-[#072167] dark:text-blue-400" />
                <span>Create a Student Account</span>
              </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
