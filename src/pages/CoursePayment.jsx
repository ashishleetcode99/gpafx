"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { mockCourses } from "@/data/mock-data";
import {
  fetchPaymentSettings,
  fetchEnrollmentStatus,
  submitCoursePayment,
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
  Award,
} from "lucide-react";

export default function CoursePaymentPage({ params }) {
  const router = useRouter();
  const { user } = useAuth();
  const resolvedParams = params ?? null;
  const slug = resolvedParams?.slug || "sbi-po-prelims-mastery";

  const course = mockCourses.find((c) => c.slug === slug) || mockCourses[0];
  const coursePrice = Math.round(course.price / 100);
  const originalPrice = Math.round(course.originalPrice / 100);

  // Payment settings state
  const [paymentSettings, setPaymentSettings] = useState({
    upiId: "gyanprapti@okaxis",
    payeeName: "Gyan Prapti Academy",
    qrImageUrl: "",
    instructions:
      "Scan QR using any UPI App (GPay, PhonePe, Paytm, BHIM). After payment, enter your 12-digit UTR number below for admin verification.",
  });

  // Enrollment Status state: "NONE" | "PENDING" | "APPROVED" | "REJECTED"
  const [enrollmentStatus, setEnrollmentStatus] = useState("NONE");
  const [existingEnrollment, setExistingEnrollment] = useState(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Form inputs
  const [studentName, setStudentName] = useState(user?.name || "");
  const [studentEmail, setStudentEmail] = useState(user?.email || "");
  const [studentPhone, setStudentPhone] = useState(user?.phone || "");
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [formError, setFormError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Load live payment settings from backend
  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetchPaymentSettings();
        if (res && res.data) {
          setPaymentSettings((prev) => ({ ...prev, ...res.data }));
        }
      } catch (err) {
        console.warn("Could not load remote payment settings, using defaults.", err);
      }
    }
    loadSettings();
  }, []);

  // Pre-fill user details when available
  useEffect(() => {
    if (user?.name && !studentName) setStudentName(user.name);
    if (user?.email && !studentEmail) setStudentEmail(user.email);
  }, [user]);

  // Check enrollment status
  const checkStatus = async () => {
    const studentId = user?.email || user?.id || studentEmail;
    if (!studentId || !course?.id) {
      setLoadingStatus(false);
      return;
    }

    setLoadingStatus(true);
    try {
      // Check local storage quick cache
      try {
        const storedApproved = localStorage.getItem("gpa_enrolled_courses");
        if (storedApproved) {
          const list = JSON.parse(storedApproved);
          if (list.includes(course.id) || list.includes(course.slug)) {
            setEnrollmentStatus("APPROVED");
          }
        }
      } catch {}

      const res = await fetchEnrollmentStatus(studentId, course.id);
      if (res && res.status) {
        setEnrollmentStatus(res.status);
        if (res.enrollment) {
          setExistingEnrollment(res.enrollment);
          if (res.enrollment.utrNumber) setUtrNumber(res.enrollment.utrNumber);
        }
        if (res.status === "APPROVED") {
          // Sync localStorage
          try {
            const stored = localStorage.getItem("gpa_enrolled_courses");
            const list = stored ? JSON.parse(stored) : [];
            if (!list.includes(course.id)) {
              list.push(course.id);
              localStorage.setItem("gpa_enrolled_courses", JSON.stringify(list));
            }
          } catch {}
        }
      }
    } catch (err) {
      console.warn("Status check deferred:", err.message);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    checkStatus();
  }, [user, course?.id, studentEmail]);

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

    if (!studentEmail.trim()) {
      setFormError("Student email is required for enrollment verification.");
      return;
    }
    if (!utrNumber.trim() || utrNumber.trim().length < 8) {
      setFormError("Please enter a valid 12-digit UPI UTR / Transaction Reference ID.");
      return;
    }

    setIsSubmitting(true);
    try {
      const studentId = user?.email || user?.id || studentEmail.trim();
      const payload = {
        userId: studentId,
        studentName: studentName.trim() || "Student Aspirant",
        studentEmail: studentEmail.trim(),
        studentPhone: studentPhone.trim(),
        courseId: course.id,
        courseTitle: course.title,
        amount: coursePrice,
        paymentMethod: "UPI_QR",
        utrNumber: utrNumber.trim(),
        screenshotUrl: screenshotUrl || "",
      };

      const res = await submitCoursePayment(payload);
      if (res && res.success) {
        setSubmitSuccess(true);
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

  // Dynamic UPI URI & QR Code generator URL
  const upiUri = `upi://pay?pa=${paymentSettings.upiId}&pn=${encodeURIComponent(
    paymentSettings.payeeName
  )}&am=${coursePrice}&tn=${encodeURIComponent("GPA-" + course.title)}&cu=INR`;

  const dynamicQrUrl = paymentSettings.qrImageUrl
    ? paymentSettings.qrImageUrl
    : `https://api.qrserver.com/v1/create-qr-code/?size=260x260&margin=8&data=${encodeURIComponent(
        upiUri
      )}`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans">
      {/* Top Navigation */}
      <div className="border-b border-slate-800 bg-slate-900/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <Link
            href={`/courses/${course.slug}`}
            className="inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-semibold"
          >
            <ArrowLeft size={18} />
            Back to Course Details
          </Link>
          <div className="flex items-center gap-2 text-xs font-bold px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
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
            Complete your UPI/QR payment to join Gyan Prapti Academy. Once verified by our admissions desk, all video lectures & study materials will unlock.
          </p>
        </div>

        {/* ================= IF ALREADY APPROVED ================= */}
        {enrollmentStatus === "APPROVED" && (
          <div className="mb-8 p-6 rounded-3xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500 flex items-center justify-center text-white shrink-0 shadow-lg shadow-emerald-500/20">
                <CheckCircle2 size={32} />
              </div>
              <div>
                <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                  Access Granted • Enrolled
                </span>
                <h3 className="text-xl font-bold text-white mt-1">
                  You are officially enrolled in this course!
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Your payment has been verified by the academy admin. All video lectures, test series, and notes are unlocked.
                </p>
              </div>
            </div>
            <Link
              href={`/courses/${course.slug}/learn`}
              className="px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm transition-all shadow-lg shadow-emerald-600/30 shrink-0 flex items-center gap-2"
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
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                    Verification In Progress
                  </span>
                  {existingEnrollment?.utrNumber && (
                    <span className="text-xs font-mono text-slate-400">
                      UTR: {existingEnrollment.utrNumber}
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-bold text-white mt-1">
                  Payment Submitted — Awaiting Admin Approval
                </h3>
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
                <h3 className="text-xl font-bold text-white mt-1">
                  Payment Verification Declined
                </h3>
                <p className="text-xs text-slate-300 mt-1 max-w-xl">
                  {existingEnrollment?.notes
                    ? `Admin Note: "${existingEnrollment.notes}"`
                    : "The 12-digit UTR number submitted could not be matched with our bank statement. Please verify and re-submit your correct transaction details below."}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Grid Split: Left = Course Summary & UPI QR Code | Right = Form Submission */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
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
                    {course.lessons} Lessons • {course.duration} • Lifetime Access
                  </p>
                </div>
              </div>

              {/* Pricing Line */}
              <div className="pt-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">Total Payable Amount:</p>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="text-3xl font-black text-white">₹{coursePrice}</span>
                    <span className="text-sm text-slate-500 line-through">₹{originalPrice}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-bold text-xs">
                    Special Academic Discount
                  </span>
                </div>
              </div>
            </div>

            {/* UPI & QR Code Box */}
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 backdrop-blur-xl shadow-xl flex flex-col items-center text-center">
              <div className="flex items-center gap-2 mb-3 text-xs font-bold text-slate-300">
                <QrCode size={18} className="text-red-400" />
                <span>Scan & Pay with Any UPI App</span>
              </div>

              {/* Real QR Code Container */}
              <div className="p-3 bg-white rounded-2xl shadow-2xl border-4 border-slate-700/60 inline-block mb-4">
                <img
                  src={dynamicQrUrl}
                  alt="GPA Official Payment QR Code"
                  className="w-48 h-48 sm:w-56 sm:h-56 object-contain rounded-lg"
                />
              </div>

              {/* Payee Info */}
              <p className="text-sm font-bold text-white">{paymentSettings.payeeName}</p>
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
              <div className="w-full mt-4 pt-4 border-t border-slate-800 flex items-center justify-center gap-3 text-[11px] text-slate-400 font-semibold">
                <span>Google Pay</span> • <span>PhonePe</span> • <span>Paytm</span> • <span>BHIM UPI</span> • <span>Cred</span>
              </div>
            </div>
          </div>

          {/* ================= RIGHT COLUMN: VERIFICATION FORM ================= */}
          <div className="lg:col-span-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-xl">
              <div className="mb-6">
                <h3 className="text-xl font-bold text-white flex items-center gap-2">
                  <Lock size={18} className="text-red-500" /> Step 2: Submit Payment Reference
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Once your UPI transaction succeeds, copy the 12-digit UTR/UPI Ref No. from your payment app and submit below.
                </p>
              </div>

              {formError && (
                <div className="mb-6 p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2.5">
                  <AlertCircle size={18} className="shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {submitSuccess && enrollmentStatus === "PENDING" && (
                <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2.5">
                  <CheckCircle2 size={18} className="shrink-0" />
                  <span>
                    Your payment details have been submitted! Our admin team has received your UTR and will approve your access shortly.
                  </span>
                </div>
              )}

              <form onSubmit={handleSubmitPayment} className="space-y-4">
                {/* Student Full Name */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Student Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="Enter full name for course certificate"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                  />
                </div>

                {/* Student Email */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Student Email Address <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="student@example.com"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Your course access and receipt will be tied to this email account.
                  </p>
                </div>

                {/* Mobile Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    WhatsApp / Contact Number
                  </label>
                  <input
                    type="tel"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-red-500 transition"
                  />
                </div>

                {/* 12-Digit UTR Number */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    12-Digit UPI UTR / Transaction Reference ID <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={20}
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value.replace(/\s+/g, ""))}
                    placeholder="e.g. 412345678901 or UPI Ref No."
                    className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-purple-300 placeholder-slate-600 focus:outline-none focus:border-red-500 transition"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Found in your UPI app under transaction details (labeled "UPI Ref No." or "UTR").
                  </p>
                </div>

                {/* Optional Screenshot Upload */}
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Payment Screenshot (Optional but speeds up approval)
                  </label>
                  <label className="cursor-pointer border-2 border-dashed border-slate-800 hover:border-slate-700 bg-slate-950/60 rounded-2xl p-4 flex flex-col items-center justify-center text-center transition">
                    <Upload size={20} className="text-slate-400 mb-1" />
                    <span className="text-xs font-bold text-slate-300">
                      {screenshotUrl ? "Screenshot Attached (Click to change)" : "Upload Payment Screenshot"}
                    </span>
                    <span className="text-[10px] text-slate-500 mt-0.5">PNG, JPG up to 5MB</span>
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
                </div>

                {/* Submission Button */}
                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={isSubmitting || enrollmentStatus === "APPROVED"}
                    className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 disabled:opacity-50 text-white font-bold text-sm transition-all shadow-xl shadow-red-600/30 flex items-center justify-center gap-2 hover:scale-[1.01]"
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" /> Submitting for Verification...
                      </>
                    ) : enrollmentStatus === "APPROVED" ? (
                      <>
                        <CheckCircle2 size={16} /> Course Already Approved
                      </>
                    ) : enrollmentStatus === "PENDING" ? (
                      <>
                        <CheckCircle2 size={16} /> Update Payment Proof
                      </>
                    ) : (
                      <>
                        <ShieldCheck size={18} /> Submit Payment for Admin Verification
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
                    Need urgent activation? Call or WhatsApp our admissions desk at{" "}
                    <span className="text-slate-200 font-bold">+91 98765 43210</span>.
                  </span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
