"use client";
import BrandName from "@/components/BrandName";
import { useState } from "react";
import Link from "next/link";
import Footer from "@/components/Footer";
import Navbar from "@/components/Navbar";
import OtpForm from "@/components/OtpForm";
import { useAuth } from "@/context/AuthContext";
import { ArrowRight, GraduationCap, AlertCircle, ShieldCheck, PlayCircle, FileText, BookOpen, Trophy, Zap, Headphones, Users, UserPlus } from "lucide-react";

export default function RegisterPage() {
  const { register, verifyRegistration } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Set once a code was emailed: { signupId, notice }
  const [pending, setPending] = useState(null);

  const requestCode = async () => {
    const res = await register(name.trim(), email.trim(), password, phone.trim());
    if (res.success) setPending({ signupId: res.data.signupId, notice: res.message });
    return res;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!name.trim() || !email.trim() || !password) {
      setErrorMsg("Please complete all required fields.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);
    const res = await requestCode();
    setIsSubmitting(false);

    if (!res.success) {
      setErrorMsg(res.message || "Registration failed. Please try again.");
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gradient-to-br from-[#edf4fc] via-[#f8fafc] to-[#fdf7f5] dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100 transition-colors duration-200 relative">
      <Navbar />
      <main className="flex-1 flex flex-col justify-center pt-28 pb-16 px-4 sm:px-6">
        <div className="mx-auto w-full max-w-5xl space-y-6">
          <div className="rounded-[28px] border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl shadow-slate-900/10 dark:shadow-black/50 grid grid-cols-1 lg:grid-cols-12">
            {/* Left Navy Panel matching reference */}
            <div className="lg:col-span-5 bg-[#07162c] text-white p-8 sm:p-10 flex flex-col justify-between relative overflow-hidden">
              <div className="relative z-10">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-bold text-amber-300">
                  <GraduationCap size={14} /> GPA Student Registration
                </span>
                <h2 className="mt-5 text-3xl sm:text-4xl font-black tracking-tight leading-tight">
                  Create Your <br />
                  <span className="text-amber-400">Account</span>
                </h2>
                <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Join <BrandName className="font-semibold" /> to access courses, study materials and CBT mock tests.
                </p>

                <div className="mt-7 space-y-3.5">
                  {[
                    { icon: PlayCircle, text: "Explore Quality Courses" },
                    { icon: FileText, text: "Take Mock Tests" },
                    { icon: BookOpen, text: "Access Study Materials" },
                    { icon: Trophy, text: "Track Your Progress" },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.text} className="flex items-center gap-3 text-xs sm:text-sm font-semibold text-slate-100">
                        <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0 text-amber-300">
                          <Icon size={15} />
                        </div>
                        <span>{item.text}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="relative z-10 pt-8 mt-8 border-t border-white/10">
                <p className="font-serif italic text-lg font-bold text-white">Dream Big...</p>
                <p className="font-serif italic text-lg font-bold text-amber-400 pl-4">Achieve Bigger...</p>
              </div>
            </div>

            {/* Right Form Panel */}
            <div className="lg:col-span-7 p-7 sm:p-10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#991b1b] dark:text-red-400">
                  <UserPlus size={14} /> GPA Student Registration
                </p>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-[11px] font-bold">
                  <GraduationCap size={13} /> Student Account
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-black text-[#07162c] dark:text-white tracking-tight">
                {pending ? "Verify your email" : "Create your account"}
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {pending
                  ? "Your account will be created after you enter the code."
                  : <>Join <BrandName className="font-semibold" /> to access courses, study materials, and CBT mock tests.</>}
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

            {pending ? (
              <div className="mt-6">
                <OtpForm
                  email={email.trim()}
                  notice={pending.notice}
                  submitLabel="Verify & Create Account"
                  onVerify={(code) => verifyRegistration(pending.signupId, code)}
                  onResend={requestCode}
                  onChangeEmail={() => setPending(null)}
                />
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-name"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Full Name *
                </label>
                <input
                  id="reg-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  autoComplete="name"
                  placeholder="Enter your full name"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Email Address *
                </label>
                <input
                  id="reg-email"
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
                  htmlFor="reg-phone"
                  className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                >
                  Mobile Number
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                  placeholder="10-digit mobile number"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Password *
                  </label>
                  <input
                    id="reg-password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Min 8 characters"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Confirm Password *
                  </label>
                  <input
                    id="reg-confirm"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    placeholder="Re-enter password"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 focus:bg-white dark:focus:bg-slate-900 transition font-medium"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-red-600 hover:bg-red-700 disabled:opacity-60 px-6 py-4 text-sm font-bold text-white shadow-lg shadow-slate-900/15 transition mt-2"
              >
                <ShieldCheck size={16} />
                <span>{isSubmitting ? "Sending code..." : "Continue"}</span>
                <ArrowRight size={16} />
              </button>
            </form>
            )}

              <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400 font-medium">
                Already have an account?{" "}
                <Link href="/login" className="text-[#991b1b] dark:text-red-400 font-bold hover:underline">
                  Sign in
                </Link>
              </p>
            </div>
          </div>

          {/* Bottom Trust Strip matching reference */}
          <div className="rounded-2xl bg-white/90 dark:bg-slate-900/90 border border-slate-200/80 dark:border-slate-800 px-6 py-4 shadow-sm grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-bold text-[#07162c] dark:text-slate-200">
            {[
              { icon: ShieldCheck, label: "Secure & Reliable" },
              { icon: Zap, label: "Fast Access" },
              { icon: Headphones, label: "Academic Support" },
              { icon: Users, label: "Student Friendly Platform" },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <div key={t.label} className="flex items-center justify-center gap-2">
                  <Icon size={15} className="text-[#072167] dark:text-blue-400 shrink-0" />
                  <span>{t.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
