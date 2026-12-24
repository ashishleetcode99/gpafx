"use client";
import BrandName, { BrandText } from "@/components/BrandName";
import { useState, useEffect } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/context/AuthContext";
import {
  fetchPaymentSettings,
  fetchEnrollmentStatus,
  submitCoursePayment,
  checkCoupon,
} from "@/api/apiClient";
import {
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Copy,
  Check,
  Upload,
  QrCode,
  Smartphone,
  Lock,
  RefreshCw,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import { discountOf, rupees } from "@/utils/courses";

export default function CoursePaymentPage({ course }) {
  const { user } = useAuth();

  // The price after a coupon, as the server calculated it; null without a coupon
  const [coupon, setCoupon] = useState(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState("");
  const [checkingCoupon, setCheckingCoupon] = useState(false);
  const amount = coupon ? coupon.amount : course.price;
  const isFree = amount === 0;

  // Payment settings saved by the admin; null until they have loaded
  const [paymentSettings, setPaymentSettings] = useState(null);
  const [settingsError, setSettingsError] = useState(false);

  // Enrollment Status state: "NONE" | "PENDING" | "APPROVED" | "REJECTED"
  const [enrollmentStatus, setEnrollmentStatus] = useState("NONE");
  const [existingEnrollment, setExistingEnrollment] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState("");

  // Form inputs
  const [studentName, setStudentName] = useState(user?.name || "");
  const [studentPhone, setStudentPhone] = useState(user?.phone || "");
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [formError, setFormError] = useState("");

  // Load live payment settings from backend
  const loadSettings = async () => {
    setSettingsError(false);
    try {
      setPaymentSettings(await fetchPaymentSettings());
    } catch (err) {
      console.error("Could not load payment settings:", err);
      setSettingsError(true);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  // Pre-fill user details when available
  useEffect(() => {
    if (user?.name && !studentName) setStudentName(user.name);
  }, [user]);

  // Check enrollment status
  const checkStatus = async () => {
    if (!user) {
      setLoadingStatus(false);
      return;
    }
    setLoadingStatus(true);
    setStatusError("");
    try {
      const { status, enrollment } = await fetchEnrollmentStatus(course.id);
      setEnrollmentStatus(status);
      setExistingEnrollment(enrollment);
      if (enrollment?.utrNumber) setUtrNumber(enrollment.utrNumber);
      if (status === "REJECTED" && enrollment?.couponCode) {
        // The student already paid the discounted price, so offer the same coupon again
        setCouponCode(enrollment.couponCode);
        checkCoupon(course.id, enrollment.couponCode).then(setCoupon, (err) => setCouponError(err.message));
      }
    } catch (err) {
      console.error("Could not load the course status:", err);
      setStatusError("We could not check whether you have already paid. Check the status before you pay.");
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, [user?.id, course.id]);

  const applyCoupon = async (e) => {
    e.preventDefault();
    setCheckingCoupon(true);
    setCouponError("");
    try {
      setCoupon(await checkCoupon(course.id, couponCode));
    } catch (err) {
      setCouponError(err.message);
    } finally {
      setCheckingCoupon(false);
    }
  };
  const removeCoupon = () => {
    setCoupon(null);
    setCouponCode("");
  };

  // Copy UPI ID
  const handleCopyUpi = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(paymentSettings.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2500);
    }
  };

  // Handle proof screenshot upload
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError("Screenshot image file size must be less than 5MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setScreenshotUrl(reader.result);
      setFormError("");
    };
    reader.readAsDataURL(file);
  };

  // Submit payment form
  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    setFormError("");

    if (!isFree && !/^\d{12}$/.test(utrNumber)) {
      setFormError("Enter the 12-digit UTR number from your payment app.");
      return;
    }

    setIsSubmitting(true);
    try {
      // The server takes the student from the login and works out the amount itself
      const payload = {
        studentName: studentName.trim(),
        studentPhone: studentPhone.trim(),
        courseId: course.id,
        couponCode: coupon?.couponCode || "",
        utrNumber: isFree ? "" : utrNumber,
        screenshotUrl: isFree ? "" : screenshotUrl,
      };

      const res = await submitCoursePayment(payload);
      if (res && res.success) {
        setEnrollmentStatus("PENDING");
        setExistingEnrollment(res.data);
      } else {
        setFormError(res?.message || "Failed to submit payment proof. Please try again.");
      }
    } catch (err) {
      setFormError(err.message || "Network error. Please check connection and try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Paying from this link or its QR fills in the exact amount
  const upiUri = `upi://pay?pa=${paymentSettings?.upiId}&pn=${encodeURIComponent(
    paymentSettings?.payeeName || ""
  )}&am=${(amount / 100).toFixed(2)}&tn=${encodeURIComponent(`GPA ${course.title}`.slice(0, 50))}&cu=INR`;
  const canBuy = user && (enrollmentStatus === "NONE" || enrollmentStatus === "REJECTED");

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navigation */}
      <div className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3">
          <Link
            href={`/courses/${course.slug}`}
            className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-semibold"
          >
            <ArrowLeft size={18} />
            <span className="sm:hidden">Back</span><span className="hidden sm:inline">Back to Course Details</span>
          </Link>
          <div className="flex items-center gap-2 text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <ShieldCheck size={16} /> 256-Bit Encrypted Admissions Portal
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 py-8 w-full">
        {/* Page Heading */}
        <div className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            Secure Course Enrollment & Verification
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Complete your UPI/QR payment to join <BrandName className="font-semibold" />. Once verified by our admissions desk, all video lectures & study materials will unlock.
          </p>
        </div>

        {/* ================= IF ALREADY APPROVED ================= */}
        {enrollmentStatus === "APPROVED" && (
          <div className="mb-8 p-5 sm:p-6 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-slate-900/15">
                <CheckCircle2 size={32} />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider inline-block px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  Access Granted • Enrolled
                </span>
                <h2 className="text-xl font-bold text-white mt-1">
                  You are officially enrolled in this course!
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  Your payment has been verified by the academy admin. All video lectures, test series, and notes are unlocked.
                </p>
              </div>
            </div>
            <Link
              href={`/courses/${course.slug}/learn`}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-lg shadow-slate-900/15 shrink-0 flex items-center justify-center gap-2"
            >
              <BookOpen size={18} /> Open Course Player
            </Link>
          </div>
        )}

        {/* ================= IF PENDING VERIFICATION ================= */}
        {enrollmentStatus === "PENDING" && (
          <div className="mb-8 p-6 rounded-3xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Clock size={32} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                    Verification In Progress
                  </span>
                  {existingEnrollment?.utrNumber && (
                    <span className="text-xs font-mono text-slate-400">
                      UTR: {existingEnrollment.utrNumber}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-white mt-1">
                  Payment Submitted — Awaiting Admin Approval
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-xl">
                  Like top MNC institutes, our faculty desk manually checks every transaction reference against our bank statement before granting premium access. Approval usually takes 15–30 minutes during working hours.
                </p>
              </div>
            </div>
            <button
              onClick={checkStatus}
              disabled={loadingStatus}
              className="px-5 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-bold text-xs transition border border-slate-700 flex items-center gap-2 shrink-0"
            >
              <RefreshCw size={14} className={loadingStatus ? "animate-spin" : ""} />
              Check Status
            </button>
          </div>
        )}

        {/* ================= IF REJECTED ================= */}
        {enrollmentStatus === "REJECTED" && (
          <div className="mb-8 p-6 rounded-3xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-red-500/20 text-red-400 border border-red-500/30 flex items-center justify-center shrink-0">
                <AlertCircle size={32} />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-300">
                  Verification Issue
                </span>
                <h2 className="text-xl font-bold text-white mt-1">
                  Payment Verification Declined
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-xl">
                  {existingEnrollment?.notes
                    ? `Admin Note: "${existingEnrollment.notes}"`
                    : "The 12-digit UTR number submitted could not be matched with our bank statement. Please verify and re-submit your correct transaction details below."}
                </p>
              </div>
            </div>
          </div>
        )}

        {!user && (
          <div className="p-6 rounded-3xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-white">Sign in to buy this course</h2>
              <p className="text-sm text-slate-300 mt-1">Your course opens in the account you sign in with.</p>
            </div>
            <div className="flex gap-3 shrink-0">
              <Link href="/login" className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-sm font-bold text-white transition">Sign in</Link>
              <Link href="/register" className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-white transition">Create account</Link>
            </div>
          </div>
        )}

        {statusError && (
          <div role="alert" className="mb-8 p-6 rounded-3xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-slate-200">{statusError}</p>
            <button type="button" onClick={checkStatus} disabled={loadingStatus} className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-white transition shrink-0">Check status</button>
          </div>
        )}

        {canBuy && !paymentSettings && (
          settingsError ? (
            <div role="alert" className="p-6 rounded-3xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">Payment details could not be loaded</h2>
                <p className="text-sm text-slate-300 mt-1">
                  Please do not pay to any saved or old UPI ID. Try again in a moment.
                </p>
              </div>
              <button
                type="button"
                onClick={loadSettings}
                className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-white transition flex items-center justify-center gap-2 shrink-0"
              >
                <RefreshCw size={16} /> Try again
              </button>
            </div>
          ) : (
            <p role="status" className="p-6 text-sm text-slate-300 flex items-center gap-2">
              <RefreshCw size={16} className="animate-spin" /> Loading payment details...
            </p>
          )
        )}

        {/* Grid Split: Left = Course Summary & UPI QR Code | Right = Form Submission */}
        {canBuy && !statusError && !loadingStatus && paymentSettings && <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* ================= LEFT COLUMN: QR CODE & PAYMENT DETAILS ================= */}
          <div className="lg:col-span-6 space-y-6">
            {/* Course Summary Card */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 backdrop-blur-xl shadow-xl">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-500/20 text-purple-300 uppercase">
                    {course.category}
                  </span>
                  <h2 className="text-lg font-bold text-white mt-1">{course.title}</h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {[course.instructor && `By ${course.instructor.name}`, course.duration, "Lifetime Access"].filter(Boolean).join(" • ")}
                  </p>
                </div>
              </div>

              {/* Pricing Line */}
              <div className="pt-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-400">Total Payable Amount:</p>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-3xl font-black text-white">{rupees(amount)}</span>
                    {coupon ? (
                      <span className="text-sm text-slate-400 line-through">{rupees(coupon.listPrice)}</span>
                    ) : discountOf(course) > 0 && (
                      <span className="text-sm text-slate-400 line-through">{rupees(course.originalPrice)}</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Coupon */}
              {coupon ? (
                <div role="status" className="mt-4 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-emerald-300">{coupon.couponCode}: you save {rupees(coupon.discount)}</p>
                  <button type="button" onClick={removeCoupon} className="px-3 py-2 rounded-xl text-xs font-bold text-slate-200 hover:bg-slate-800 transition">Remove</button>
                </div>
              ) : (
                <form onSubmit={applyCoupon} className="mt-4">
                  <label htmlFor="coupon-code" className="block text-xs font-bold text-slate-300 mb-1.5">Coupon code (optional)</label>
                  <div className="flex gap-2">
                    <input
                      id="coupon-code"
                      type="text"
                      required
                      autoComplete="off"
                      value={couponCode}
                      onChange={(e) => { setCouponCode(e.target.value); setCouponError(""); }}
                      aria-invalid={Boolean(couponError)}
                      aria-describedby={couponError ? "coupon-error" : undefined}
                      className="min-w-0 flex-1 px-4 py-3 rounded-xl bg-slate-950 border border-slate-700 text-sm uppercase text-white focus:outline-none focus:border-red-500 transition"
                    />
                    <button type="submit" disabled={checkingCoupon} className="px-5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold text-white disabled:opacity-60 transition">
                      {checkingCoupon ? "Checking..." : "Apply"}
                    </button>
                  </div>
                  {couponError && <p id="coupon-error" role="alert" className="mt-2 text-sm text-red-300">{couponError}</p>}
                </form>
              )}
            </div>

            {/* UPI & QR Code Box */}
            {!isFree && <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 backdrop-blur-xl shadow-xl flex flex-col items-center text-center">
              <div className="flex items-center gap-2 mb-3 text-xs font-bold text-slate-300">
                <QrCode size={18} className="text-red-400" />
                <span>Scan & Pay with Any UPI App</span>
              </div>

              {/* Real QR Code Container */}
              <div className="p-3 bg-white rounded-2xl shadow-2xl border-4 border-slate-700/60 inline-block mb-4">
                <QRCodeSVG value={upiUri} title={`UPI QR code to pay ${rupees(amount)}`} marginSize={2} className="w-48 h-48 sm:w-56 sm:h-56" />
              </div>
              <p className="mb-4 text-sm font-semibold text-white">This QR fills in {rupees(amount)} for you.</p>

              {paymentSettings.instructions && (
                <p className="text-xs text-slate-300 mb-4 max-w-sm whitespace-pre-line">{paymentSettings.instructions}</p>
              )}

              {paymentSettings.qrImageUrl && (
                <details className="mb-4 text-xs text-slate-300">
                  <summary className="cursor-pointer py-2 font-semibold">QR not working? Use the academy's QR</summary>
                  <p className="mt-1">Type the amount yourself: {rupees(amount)}</p>
                  <img src={paymentSettings.qrImageUrl} alt="Academy payment QR code, without an amount" loading="lazy" className="mt-2 mx-auto w-48 h-48 object-contain rounded-lg bg-white" />
                </details>
              )}

              {/* Payee Info */}
              <p className="text-sm font-bold text-white"><BrandText text={paymentSettings.payeeName} /></p>
              <p className="text-xs text-slate-400 mt-0.5">Official UPI ID for Course Admission</p>

              {/* Copyable UPI ID Box */}
              <div className="w-full mt-4 flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <div className="text-left font-mono text-sm text-purple-300 truncate pr-2">
                  {paymentSettings.upiId}
                </div>
                <button
                  type="button"
                  onClick={handleCopyUpi}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white transition flex items-center gap-1.5 shrink-0"
                >
                  {copiedUpi ? (
                    <>
                      <Check size={14} className="text-emerald-400" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copy UPI ID
                    </>
                  )}
                </button>
              </div>

              {/* Mobile Direct UPI Button */}
              <div className="w-full mt-3">
                <a
                  href={upiUri}
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-2 border border-slate-700"
                >
                  <Smartphone size={15} />
                  <span>Open Supported UPI App (Mobile)</span>
                  <ExternalLink size={13} className="text-slate-400" />
                </a>
              </div>

              {/* Supported apps */}
              <div className="w-full mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-400 font-semibold">
                <span>Google Pay</span> • <span>PhonePe</span> • <span>Paytm</span> • <span>BHIM UPI</span> • <span>Cred</span>
              </div>
            </div>}
          </div>

          {/* ================= RIGHT COLUMN: VERIFICATION FORM ================= */}
          <div className="lg:col-span-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-xl">
              <div className="mb-6">
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <Lock size={18} className="text-red-500" /> {isFree ? "Ask for your course" : "Step 2: Submit Payment Reference"}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {isFree
                    ? "Your coupon makes this course free. There is nothing to pay. The admin opens the course after checking your request."
                    : "Once your UPI transaction succeeds, copy the 12-digit UTR/UPI Ref No. from your payment app and submit below."}
                </p>
              </div>

              {formError && (
                <div className="mb-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2.5">
                  <AlertCircle size={18} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <form onSubmit={handleSubmitPayment} className="space-y-4">
                {/* Student Full Name */}
                <div>
                  <label htmlFor="course-payment-field-1" className="block text-xs font-bold text-slate-300 mb-1.5">
                    Student Full Name <span className="text-red-500">*</span>
                  </label>
                  <input id="course-payment-field-1"
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter full name for course certificate"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-red-500 transition"
                  />
                </div>

                {/* Student Email */}
                <div>
                  <label htmlFor="course-payment-field-2" className="block text-xs font-bold text-slate-300 mb-1.5">
                    Student Email Address <span className="text-red-500">*</span>
                  </label>
                  <input id="course-payment-field-2"
                    type="email"
                    required
                    readOnly
                    value={user.email}
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-red-500 transition"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Your course access and receipt will be tied to this email account.
                  </p>
                </div>

                {/* Mobile Number */}
                <div>
                  <label htmlFor="course-payment-field-3" className="block text-xs font-bold text-slate-300 mb-1.5">
                    WhatsApp / Contact Number
                  </label>
                  <input id="course-payment-field-3"
                    type="tel"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-400 focus:outline-none focus:border-red-500 transition"
                  />
                </div>

                {/* 12-Digit UTR Number */}
                {!isFree && <div>
                  <label htmlFor="course-payment-field-4" className="block text-xs font-bold text-slate-300 mb-1.5">
                    12-Digit UPI UTR / Transaction Reference ID <span className="text-red-500">*</span>
                  </label>
                  <input id="course-payment-field-4"
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={12}
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value.replace(/\D/g, ""))}
                    placeholder="e.g. 412345678901"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-purple-300 placeholder-slate-400 focus:outline-none focus:border-red-500 transition"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Found in your UPI app under transaction details (labeled "UPI Ref No." or "UTR").
                  </p>
                </div>}

                {/* Optional Screenshot Upload */}
                {!isFree && <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Payment Screenshot (Optional but speeds up approval)
                  </label>
                  <label className="cursor-pointer border-2 border-dashed border-slate-800 hover:border-slate-700 bg-slate-950/60 rounded-2xl p-4 flex flex-col items-center justify-center text-center transition">
                    <Upload size={20} className="text-slate-400 mb-1" />
                    <span className="text-xs font-bold text-slate-300">
                      {screenshotUrl ? "Screenshot Attached (Click to change)" : "Upload Payment Screenshot"}
                    </span>
                    <span className="text-[11px] text-slate-400 mt-0.5">PNG, JPG up to 5MB</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {screenshotUrl && (
                    <div className="mt-2 text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                      <CheckCircle2 size={14} /> Image ready for submission
                    </div>
                  )}
                </div>}

                {/* Submission Button */}
                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 disabled:opacity-50 text-white font-bold text-sm transition-all shadow-xl shadow-slate-900/15 flex items-center justify-center gap-2 hover:scale-[1.01]"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" /> Submitting for Verification...
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={18} /> {isFree ? "Send Request to Admin" : "Submit Payment for Admin Verification"}
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Instructions footer note */}
              <div className="mt-6 pt-5 border-t border-slate-800/80 text-xs text-slate-400 space-y-2">
                <p className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold">•</span>
                  <span>
                    Verification is typically completed within 15–30 minutes by our accounts team.
                  </span>
                </p>
                <p className="flex items-start gap-2">
                  <span className="text-amber-400 font-bold">•</span>
                  <span>
                    Need urgent activation? Send us a message from the <Link href="/contact" className="text-slate-200 font-bold underline">Contact page</Link>.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>}
      </div>
    </main>
  );
}
