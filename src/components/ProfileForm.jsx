"use client";
import { getInitials } from "@/utils/initials";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth, getStoredToken } from "@/context/AuthContext";
import { saveLogin } from "@/utils/authSession";
import { getProfileExtra, setProfileExtra } from "@/utils/content-store";
import { avatarUrl } from "@/utils/avatar";
import { compressImageFile } from "@/utils/images";
import {
  CheckCircle2,
  UserCircle,
  Phone,
  MapPin,
  BookOpen,
  Briefcase,
  Award,
  Link2,
  Hash,
  Users,
  Target,
  Clock,
  GraduationCap,
  ShieldCheck,
  Camera,
  Trash2,
  Mail,
  Building2,
  Video,
  Lock,
  AlertCircle,
  ArrowLeft,
  Loader2,
  CalendarClock,
  Sparkles,
  Shuffle,
} from "lucide-react";

const STUDENT_AVATAR_STYLES = [
  { id: "avataaars", label: "Cartoon" },
  { id: "personas", label: "Persona" },
  { id: "fun-emoji", label: "Emoji" },
  { id: "initials", label: "Initials" },
];

const FACULTY_MONOGRAM_THEMES = [
  { id: "navy", label: "Academic Navy", className: "bg-gradient-to-br from-[#072167] to-[#0f3494] text-white" },
  { id: "crimson", label: "GPA Crimson", className: "bg-gradient-to-br from-[#991b1b] to-[#dc2626] text-white" },
  { id: "slate", label: "Slate Executive", className: "bg-gradient-to-br from-slate-800 to-slate-950 text-white" },
  { id: "emerald", label: "Emerald Scholar", className: "bg-gradient-to-br from-emerald-700 to-teal-900 text-white" },
];

const TARGET_EXAMS = [
  "UPSC CSAT",
  "Placement Preparation",
  "Defence Exams",
  "Banking Exams",
  "State PSC",
  "Insurance (LIC/NIACL)",
];

const STUDY_GOALS = [
  "1–2 hours/day",
  "3–4 hours/day",
  "5–6 hours/day",
  "7–8 hours/day",
  "8+ hours/day",
];

const SUBJECTS_OPT = [
  "Quantitative Aptitude",
  "Reasoning Ability",
  "Data Interpretation",
  "English Language",
  "Technical Language",
  "General Awareness",
  "Current Affairs",
  "Banking Awareness",
  "Static GK",
];

const FACULTY_BATCH_OPTIONS = [
  "All Students",
  "UPSC CSAT",
  "Placement Preparation",
  "Defence Exams",
  "Banking Exams",
];

function extractSeed(url) {
  const m = String(url || "").match(/seed=([^&]+)/);
  return m ? decodeURIComponent(m[1]) : "";
}


function completeness(fields) {
  const filled = fields.filter((f) => {
    if (Array.isArray(f)) return f.length > 0;
    return !!String(f || "").trim();
  }).length;
  return Math.round((filled / fields.length) * 100);
}

export default function ProfileForm({ role }) {
  const { user, updateUser } = useAuth();
  const fileInputRef = useRef(null);
  // Set while only the password changed, so profile edits that are not saved yet stay in the form
  const keepEdits = useRef(false);
  const isFaculty = role === "teacher" || user?.role === "teacher";

  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Student Avatar state
  const [avatarStyle, setAvatarStyle] = useState("avataaars");
  const [seed, setSeed] = useState("");

  // Faculty Photo / Monogram state
  const [customPhoto, setCustomPhoto] = useState("");
  const [avatarTone, setAvatarTone] = useState("navy");

  // Common fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [bio, setBio] = useState("");

  // Student fields
  const [batch, setBatch] = useState("");
  const [rollNumber, setRollNumber] = useState("");
  const [targetExam, setTargetExam] = useState(TARGET_EXAMS[0]);
  const [studyGoal, setStudyGoal] = useState(STUDY_GOALS[2]);
  const [parentName, setParentName] = useState("");
  const [parentPhone, setParentPhone] = useState("");

  // Faculty fields
  const [subject, setSubject] = useState(SUBJECTS_OPT[0]);
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");
  const [qualification, setQualification] = useState("");
  const [experience, setExperience] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [batches, setBatches] = useState(["UPSC CSAT"]);
  const [officeHours, setOfficeHours] = useState("");
  const [facultyCode, setFacultyCode] = useState("");
  const [linkedin, setLinkedin] = useState("");
  const [youtubeChannel, setYoutubeChannel] = useState("");
  const [achievements, setAchievements] = useState("");

  // Password Change Widget
  const [showPasswordBox, setShowPasswordBox] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdStatus, setPwdStatus] = useState({ type: "", text: "" });
  const [pwdLoading, setPwdLoading] = useState(false);

  useEffect(() => {
    if (!user) return;
    if (keepEdits.current) {
      keepEdits.current = false;
      return;
    }
    const ex = getProfileExtra(user.id);
    setName(user.name ?? "");
    setPhone(user.phone ?? ex.phone ?? "");
    setCity(user.city ?? ex.city ?? "");
    setBio(user.bio ?? ex.bio ?? "");

    // Photo / Avatar hydration (ignore legacy dicebear defaults for faculty unless no custom photo)
    const rawPhoto = user.profileImage || user.avatar || ex.profileImage || "";
    if (isFaculty) {
      setCustomPhoto(rawPhoto && !String(rawPhoto).includes("dicebear.com") ? rawPhoto : "");
      setAvatarTone(user.avatarTone || ex.avatarTone || "navy");
    } else {
      setSeed(extractSeed(user.avatar || rawPhoto) || user.id);
      setCustomPhoto(rawPhoto && !String(rawPhoto).includes("dicebear.com") ? rawPhoto : "");
    }

    // Student hydration
    setBatch(user.batch ?? ex.batch ?? "");
    setRollNumber(user.rollNumber ?? ex.rollNumber ?? "");
    setTargetExam(user.targetExam ?? ex.targetExam ?? TARGET_EXAMS[0]);
    setStudyGoal(user.studyGoalHours ?? ex.studyGoalHours ?? STUDY_GOALS[2]);
    setParentName(user.parentName ?? ex.parentName ?? "");
    setParentPhone(user.parentPhone ?? ex.parentPhone ?? "");

    // Faculty hydration
    setSubject(user.subject ?? ex.subject ?? SUBJECTS_OPT[0]);
    setDesignation(user.designation ?? ex.designation ?? "");
    setDepartment(user.department ?? ex.department ?? "");
    setQualification(user.qualification ?? ex.qualification ?? "");
    setExperience(user.experienceYears ?? ex.experienceYears ?? "");
    setSpecialization(user.specialization ?? ex.specialization ?? "");
    setBatches(
      Array.isArray(user.batches) && user.batches.length > 0
        ? user.batches
        : Array.isArray(ex.batches) && ex.batches.length > 0
        ? ex.batches
        : ["UPSC CSAT"]
    );
    setOfficeHours(user.officeHours ?? ex.officeHours ?? "");
    setFacultyCode(user.facultyCode ?? ex.facultyCode ?? `GPA-FAC-${String(user.id || "01").toUpperCase()}`);
    setLinkedin(user.linkedin ?? ex.linkedin ?? "");
    setYoutubeChannel(user.youtubeChannel ?? ex.youtubeChannel ?? "");
    setAchievements(user.achievements ?? ex.achievements ?? "");
  }, [user, isFaculty]);

  if (!user) return null;

  const studentPreview = customPhoto || avatarUrl(seed || user.id, avatarStyle);
  const facultyInitials = getInitials(name || user.name);
  const selectedTheme = FACULTY_MONOGRAM_THEMES.find((t) => t.id === avatarTone) || FACULTY_MONOGRAM_THEMES[0];

  const cScore = isFaculty
    ? completeness([
        name,
        phone,
        city,
        bio,
        subject,
        designation,
        department,
        qualification,
        experience,
        officeHours,
        batches,
      ])
    : completeness([name, phone, city, bio, batch, rollNumber, parentName, targetExam]);

  const toggleBatch = (b) => {
    setBatches((prev) => (prev.includes(b) ? prev.filter((item) => item !== b) : [...prev, b]));
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    try {
      const dataUrl = await compressImageFile(file, 360);
      setCustomPhoto(dataUrl);
    } catch (err) {
      setErrorMsg(err.message || "Could not process selected photo.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSavedMsg("");
    setErrorMsg("");

    const payload = isFaculty
      ? {
          name: name.trim(),
          phone: phone.trim(),
          city: city.trim(),
          bio: bio.trim(),
          profileImage: customPhoto || "",
          avatar: customPhoto || "",
          avatarTone,
          subject,
          designation: designation.trim(),
          department: department.trim(),
          qualification: qualification.trim(),
          experienceYears: experience.trim(),
          specialization: specialization.trim(),
          batches,
          officeHours: officeHours.trim(),
          facultyCode: facultyCode.trim(),
          linkedin: linkedin.trim(),
          youtubeChannel: youtubeChannel.trim(),
          achievements: achievements.trim(),
        }
      : {
          name: name.trim(),
          phone: phone.trim(),
          city: city.trim(),
          bio: bio.trim(),
          profileImage: studentPreview,
          avatar: studentPreview,
          batch: batch.trim(),
          rollNumber: rollNumber.trim(),
          targetExam,
          studyGoalHours: studyGoal,
          parentName: parentName.trim(),
          parentPhone: parentPhone.trim(),
        };

    try {
      const token = getStoredToken();
      const res = await fetch(`/api/auth/users/${encodeURIComponent(user.id)}/profile`, {
        method: "PUT",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save profile changes.");
      }

      updateUser(json.data || payload);
      setProfileExtra(user.id, payload);
      setSavedMsg("Profile saved permanently to your GPA account.");
      setTimeout(() => setSavedMsg(""), 4500);
    } catch (err) {
      setErrorMsg(err.message || "Unable to save profile right now. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwdStatus({ type: "", text: "" });
    if (newPassword.length < 8) {
      setPwdStatus({ type: "error", text: "New password must be at least 8 characters long." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdStatus({ type: "error", text: "New password and confirmation do not match." });
      return;
    }
    setPwdLoading(true);
    try {
      const token = getStoredToken();
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Could not update password.");
      }
      saveLogin(user, json.token); // the old login stopped working with the old password
      setPwdStatus({ type: "success", text: "Password updated successfully." });
      if (user.mustChangePassword) {
        keepEdits.current = true;
        updateUser({ mustChangePassword: false });
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPwdStatus({ type: "error", text: err.message || "Failed to update password." });
    } finally {
      setPwdLoading(false);
    }
  };

  // ================= FACULTY PROFILE EXPERIENCE =================
  if (isFaculty) {
    const specTags = specialization
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    return (
      <div className="max-w-6xl mx-auto pb-12 space-y-6">
        {/* Executive Academic Banner Header */}
        <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-br from-[#072167] via-[#0B1B3B] to-[#061026] text-white border border-slate-800 shadow-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#B91C1C] via-red-500 to-[#072167]" />
          <div className="p-5 sm:p-7 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 self-start sm:self-auto">
                {customPhoto ? (
                  <img
                    src={customPhoto}
                    alt={name || user.name}
                    className="w-full h-full rounded-2xl object-cover border-2 border-white/25 shadow-lg bg-slate-900"
                  />
                ) : (
                  <div
                    className={`w-full h-full rounded-2xl flex items-center justify-center text-2xl sm:text-3xl font-black tracking-tight border-2 border-white/20 shadow-lg ${selectedTheme.className}`}
                  >
                    {facultyInitials}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Upload Faculty Photo"
                  className="absolute -bottom-2 -right-2 w-8 h-8 rounded-xl bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg border-2 border-[#0B1B3B] transition cursor-pointer"
                >
                  <Camera size={14} />
                </button>
              </div>

              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-500/20 border border-red-400/30 text-[11px] sm:text-[11px] font-extrabold uppercase tracking-wider text-red-200">
                    <ShieldCheck size={12} /> Verified Faculty Profile
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[11px] sm:text-[11px] font-bold text-blue-100">
                    <Hash size={11} /> {facultyCode || `GPA-FAC-${user.id}`}
                  </span>
                </div>
                <h1 className="text-xl sm:text-2xl md:text-3xl font-black tracking-tight text-white break-words">
                  {name || user.name || "Faculty Member"}
                </h1>
                <p className="text-xs sm:text-sm text-blue-100/85 font-medium">
                  {designation || "Faculty Educator"} · {subject}
                  {department ? ` · ${department}` : ""}
                </p>
                <p className="text-[11px] text-slate-300">
                  Manage academic credentials, teaching subjects, assigned batches, and faculty directory profile.
                </p>
              </div>
            </div>

            {/* Profile Completeness & Quick Nav */}
            <div className="w-full lg:w-72 bg-white/10 backdrop-blur-sm border border-white/15 rounded-2xl p-4 space-y-2.5 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-blue-100">Faculty Profile Readiness</span>
                <span
                  className={`text-sm font-black ${
                    cScore >= 80 ? "text-emerald-300" : cScore >= 50 ? "text-amber-300" : "text-red-300"
                  }`}
                >
                  {cScore}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    cScore >= 80 ? "bg-emerald-400" : cScore >= 50 ? "bg-amber-400" : "bg-red-400"
                  }`}
                  style={{ width: `${cScore}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] text-blue-100/75">
                  {cScore >= 85 ? "Directory profile ready" : "Complete credentials for students"}
                </span>
                <Link
                  href="/dashboard/teacher"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-white hover:text-red-200 transition shrink-0"
                >
                  <ArrowLeft size={12} /> Faculty Hub
                </Link>
              </div>
            </div>
          </div>
        </div>

        {savedMsg && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 size={17} className="shrink-0" />
            <span>{savedMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-red-700 dark:text-red-300">
            <AlertCircle size={17} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Main 12-Col Faculty Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
          {/* LEFT COLUMN: Faculty Directory Card Preview + Account Security */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Faculty Directory Card
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
                  Live Preview
                </span>
              </div>

              <div className="flex items-start gap-3.5">
                {customPhoto ? (
                  <img
                    src={customPhoto}
                    alt={name || user.name}
                    className="w-14 h-14 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-black shrink-0 shadow-sm ${selectedTheme.className}`}
                  >
                    {facultyInitials}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-black text-slate-900 dark:text-white truncate">
                    {name || user.name}
                  </p>
                  <p className="text-xs font-semibold text-red-700 dark:text-red-400 break-words">
                    {designation || "Senior Faculty Educator"}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                    {qualification || "Qualification not added yet"}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-1 text-xs">
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <BookOpen size={13} className="text-[#072167] dark:text-blue-400" /> Primary Subject
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-right">{subject}</span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Award size={13} className="text-amber-600 dark:text-amber-400" /> Experience
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-right">
                    {experience || "Not specified"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <MapPin size={13} className="text-red-600 dark:text-red-400" /> Location
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-right">
                    {city || "GPA Campus"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 py-1.5">
                  <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <CalendarClock size={13} className="text-emerald-600 dark:text-emerald-400" /> Doubt Hours
                  </span>
                  <span className="font-bold text-slate-800 dark:text-slate-200 text-right">
                    {officeHours || "By schedule"}
                  </span>
                </div>
              </div>

              {batches.length > 0 && (
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Assigned Batches
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {batches.map((b) => (
                      <span
                        key={b}
                        className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-bold"
                      >
                        {b}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {specTags.length > 0 && (
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                    Specializations
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {specTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#072167] dark:text-blue-300 border border-blue-200/70 dark:border-blue-500/20 text-[11px] font-bold"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {bio && (
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-800/70 rounded-xl p-3 border border-slate-100 dark:border-slate-800">
                  {bio}
                </p>
              )}

              {(linkedin || youtubeChannel) && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {linkedin && (
                    <a
                      href={linkedin}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
                    >
                      <Link2 size={13} /> LinkedIn
                    </a>
                  )}
                  {youtubeChannel && (
                    <a
                      href={youtubeChannel}
                      target="_blank"
                      rel="noreferrer"
                      className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-xs font-bold text-red-700 dark:text-red-300 transition"
                    >
                      <Video size={13} /> Lectures
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Security & Password Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock size={15} className="text-[#072167] dark:text-blue-400" />
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">Account Security</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPasswordBox((v) => !v)}
                  className="text-xs font-bold text-red-700 dark:text-red-400 hover:underline cursor-pointer"
                >
                  {showPasswordBox ? "Close" : "Change Password"}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registered Login: <span className="font-semibold text-slate-700 dark:text-slate-300 break-all">{user.email}</span>
              </p>

              {showPasswordBox && (
                <form onSubmit={handlePasswordChange} className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {pwdStatus.text && (
                    <div
                      className={`p-2.5 rounded-xl text-xs font-bold ${
                        pwdStatus.type === "success"
                          ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300"
                      }`}
                    >
                      {pwdStatus.text}
                    </div>
                  )}
                  <div>
                    <label htmlFor="profile-form-field-1" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                      Current Password
                    </label>
                    <input id="profile-form-field-1"
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-[#072167]"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-form-field-2" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                      New Password (8+ chars)
                    </label>
                    <input id="profile-form-field-2"
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={8}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-[#072167]"
                    />
                  </div>
                  <div>
                    <label htmlFor="profile-form-field-3" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase mb-1">
                      Confirm New Password
                    </label>
                    <input id="profile-form-field-3"
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      minLength={8}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-[#072167]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={pwdLoading}
                    className="w-full py-2.5 rounded-xl bg-[#072167] hover:bg-[#05184d] text-white font-bold text-xs transition disabled:opacity-60 cursor-pointer"
                  >
                    {pwdLoading ? "Updating..." : "Update Password"}
                  </button>
                </form>
              )}
            </div>
          </aside>

          {/* RIGHT COLUMN: Structured Faculty Edit Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-8 space-y-5">
            {/* Hidden file input for photo upload */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />

            {/* 1. Faculty Photo & Academic Monogram */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Camera size={16} className="text-red-700 dark:text-red-400" />
                    Faculty Photograph & Monogram
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Upload a professional portrait photo or select an institutional monogram theme.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
                {customPhoto ? (
                  <img
                    src={customPhoto}
                    alt="Faculty portrait"
                    className="w-20 h-20 rounded-2xl object-cover border-2 border-slate-200 dark:border-slate-700 shrink-0"
                  />
                ) : (
                  <div
                    className={`w-20 h-20 rounded-2xl flex items-center justify-center text-2xl font-black shrink-0 shadow-sm ${selectedTheme.className}`}
                  >
                    {facultyInitials}
                  </div>
                )}

                <div className="flex-1 min-w-0 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#072167] hover:bg-[#05184d] text-white text-xs font-bold transition cursor-pointer"
                    >
                      <Camera size={14} /> {customPhoto ? "Change Photo" : "Upload Portrait Photo"}
                    </button>
                    {customPhoto && (
                      <button
                        type="button"
                        onClick={() => setCustomPhoto("")}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-red-50 hover:text-red-700 text-slate-700 dark:text-slate-300 text-xs font-bold transition cursor-pointer"
                      >
                        <Trash2 size={13} /> Use Monogram
                      </button>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Academic Monogram Theme
                    </p>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
                      {FACULTY_MONOGRAM_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setAvatarTone(t.id)}
                          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            avatarTone === t.id
                              ? "border-[#072167] dark:border-blue-400 bg-blue-50/70 dark:bg-blue-500/10 text-[#072167] dark:text-blue-300 shadow-xs"
                              : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          <span className={`w-4 h-4 rounded-md shrink-0 ${t.className}`} />
                          <span>{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. Personal & Contact Information */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <UserCircle size={16} className="text-[#072167] dark:text-blue-400" />
                Personal & Contact Information
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="faculty-name" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <UserCircle size={11} /> Full Name *
                  </label>
                  <input
                    id="faculty-name"
                    name="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    placeholder="e.g. Dr. Rajesh Kumar"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
                <div>
                  <label htmlFor="faculty-phone" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Phone size={11} /> Contact Phone
                  </label>
                  <input
                    id="faculty-phone"
                    name="phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43212"
                    type="tel"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-form-field-4" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Mail size={11} /> Official Login Email
                  </label>
                  <input id="profile-form-field-4"
                    value={user.email}
                    readOnly
                    disabled
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 px-3.5 py-2.5 text-sm text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed"
                  />
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Verified login ID · managed by administration</p>
                </div>
                <div>
                  <label htmlFor="profile-form-field-5" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <MapPin size={11} /> City / Campus Location
                  </label>
                  <input id="profile-form-field-5"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. New Delhi"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-form-field-6" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  <Sparkles size={11} /> Academic Summary / Faculty Bio
                </label>
                <textarea id="profile-form-field-6"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  rows={3}
                  placeholder="Briefly describe your teaching methodology, research background, and student mentorship focus..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition resize-y"
                />
              </div>
            </div>

            {/* 3. Academic Credentials & Teaching Portfolio */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                <Briefcase size={16} className="text-red-700 dark:text-red-400" />
                Academic Credentials & Teaching Portfolio
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-form-field-7" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Briefcase size={11} /> Academic Designation
                  </label>
                  <input id="profile-form-field-7"
                    value={designation}
                    onChange={(e) => setDesignation(e.target.value)}
                    placeholder="e.g. Senior Faculty — Quantitative Aptitude"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
                <div>
                  <label htmlFor="profile-form-field-8" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Building2 size={11} /> Department / Wing
                  </label>
                  <input id="profile-form-field-8"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="e.g. Quantitative & Analytical Sciences"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-form-field-9" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <BookOpen size={11} /> Primary Subject
                  </label>
                  <select id="profile-form-field-9"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  >
                    {SUBJECTS_OPT.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="profile-form-field-10" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Hash size={11} /> Faculty Employee Code
                  </label>
                  <input id="profile-form-field-10"
                    value={facultyCode}
                    onChange={(e) => setFacultyCode(e.target.value)}
                    placeholder="e.g. GPA-FAC-01"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-form-field-11" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <GraduationCap size={11} /> Highest Qualification
                  </label>
                  <input id="profile-form-field-11"
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                    placeholder="e.g. Ph.D. / M.Sc. Mathematics, IIT Delhi"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
                <div>
                  <label htmlFor="profile-form-field-12" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Award size={11} /> Teaching Experience
                  </label>
                  <input id="profile-form-field-12"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    placeholder="e.g. 8+ Years"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-form-field-13" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Target size={11} /> Specializations (comma-separated)
                  </label>
                  <input id="profile-form-field-13"
                    value={specialization}
                    onChange={(e) => setSpecialization(e.target.value)}
                    placeholder="e.g. UPSC CSAT, Vedic Speed Maths, Data Interpretation"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
                <div>
                  <label htmlFor="profile-form-field-14" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <CalendarClock size={11} /> Doubt Resolution & Office Hours
                  </label>
                  <input id="profile-form-field-14"
                    value={officeHours}
                    onChange={(e) => setOfficeHours(e.target.value)}
                    placeholder="e.g. Mon–Sat · 4:00 PM – 6:30 PM IST"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>

              {/* Assigned Exam Batches */}
              <div>
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-2">
                  <Users size={11} /> Assigned Teaching Batches
                </label>
                <div className="flex flex-wrap gap-2">
                  {FACULTY_BATCH_OPTIONS.map((b) => {
                    const selected = batches.includes(b);
                    return (
                      <button
                        key={b}
                        type="button"
                        onClick={() => toggleBatch(b)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                          selected
                            ? "bg-[#072167] text-white border-[#072167] shadow-xs"
                            : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {b}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="profile-form-field-15" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  <Award size={11} /> Key Mentorship Highlights & Achievements
                </label>
                <input id="profile-form-field-15"
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  placeholder="e.g. Authored GPA CSAT Quantitative Workbook · Mentored 500+ qualifiers"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-form-field-16" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Link2 size={11} /> LinkedIn Profile URL
                  </label>
                  <input id="profile-form-field-16"
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    placeholder="https://linkedin.com/in/yourname"
                    type="url"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
                <div>
                  <label htmlFor="profile-form-field-17" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                    <Video size={11} /> YouTube Lecture Channel / Playlist
                  </label>
                  <input id="profile-form-field-17"
                    value={youtubeChannel}
                    onChange={(e) => setYoutubeChannel(e.target.value)}
                    placeholder="https://www.youtube.com/@gpa-gyanpraptiacademy"
                    type="url"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-[#072167] transition"
                  />
                </div>
              </div>
            </div>

            {/* Persistent Save Action Bar */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Changes save directly to your Faculty account in the GPA database.
              </p>
              <button
                type="submit"
                disabled={saving}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#B91C1C] to-red-600 hover:from-red-800 hover:to-red-700 text-white font-bold text-sm transition shadow-md shadow-slate-900/15 disabled:opacity-60 cursor-pointer"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                {saving ? "Saving Changes..." : "Save Faculty Profile"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // ================= STUDENT PROFILE EXPERIENCE =================
  return (
    <div className="max-w-3xl mx-auto pb-14 space-y-5">
      <div>
        <div className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider mb-1">
          <UserCircle size={13} /> Account Settings
        </div>
        <h1 className="text-2xl font-black text-slate-900 dark:text-white">My Profile</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Manage your GPA identity, target exam, and learning preferences</p>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Profile Completeness</span>
          <span className={`text-xs font-black ${cScore >= 80 ? "text-emerald-600 dark:text-emerald-400" : cScore >= 50 ? "text-amber-600 dark:text-amber-400" : "text-red-600 dark:text-red-400"}`}>{cScore}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
          <div className={`h-full rounded-full transition-all duration-500 ${cScore >= 80 ? "bg-emerald-500" : cScore >= 50 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${cScore}%` }} />
        </div>
        {cScore < 100 && <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">Fill all fields to complete your profile and unlock full platform features.</p>}
      </div>

      {savedMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 size={15} /> {savedMsg}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 flex items-center gap-2 text-xs font-bold text-red-700 dark:text-red-300">
          <AlertCircle size={15} /> {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
          <h2 className="text-sm font-black text-slate-900 dark:text-white mb-4">Profile Picture</h2>
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative shrink-0 self-start sm:self-auto">
              <img src={studentPreview} alt="Avatar" className="w-20 h-20 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 object-cover" />
              <button
                type="button"
                onClick={() => {
                  setCustomPhoto("");
                  setSeed(`${name || user.id}-${Date.now()}`);
                }}
                title="Shuffle"
                className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-red-600 text-white flex items-center justify-center shadow-md hover:bg-red-700 transition cursor-pointer"
              >
                <Shuffle size={12} />
              </button>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">Avatar Style</p>
              <div className="flex flex-wrap gap-2">
                {STUDENT_AVATAR_STYLES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setCustomPhoto("");
                      setAvatarStyle(s.id);
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      avatarStyle === s.id && !customPhoto
                        ? "bg-red-600 text-white"
                        : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                    }`}
                  >
                    <img src={avatarUrl(seed || "sample", s.id)} alt={s.label} className="w-4 h-4 rounded" />
                    {s.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">Click shuffle to generate a new look</p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-black text-slate-900 dark:text-white">Basic Information</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-form-field-18" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <UserCircle size={11} /> Full Name *
              </label>
              <input id="profile-form-field-18" value={name} onChange={(e) => setName(e.target.value)} required className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
            </div>
            <div>
              <label htmlFor="profile-form-field-19" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <Phone size={11} /> Phone Number
              </label>
              <input id="profile-form-field-19" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" type="tel" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
            </div>
          </div>

          <div>
            <label htmlFor="profile-form-field-20" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Email Address</label>
            <input id="profile-form-field-20" value={user.email} readOnly disabled className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 px-4 py-3 text-sm text-slate-500 dark:text-slate-400 outline-none cursor-not-allowed" />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Email is your login ID · cannot be changed</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-form-field-21" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <MapPin size={11} /> City
              </label>
              <input id="profile-form-field-21" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. New Delhi" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
            </div>
            <div>
              <label htmlFor="profile-form-field-22" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <Sparkles size={11} /> Short Bio
              </label>
              <input id="profile-form-field-22" value={bio} onChange={(e) => setBio(e.target.value)} placeholder="A line about yourself..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
          <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap size={15} className="text-red-500" /> Academic Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-form-field-23" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <Target size={11} /> Target Exam
              </label>
              <select id="profile-form-field-23" value={targetExam} onChange={(e) => setTargetExam(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition">
                {TARGET_EXAMS.map((exam) => <option key={exam}>{exam}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="profile-form-field-24" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <Clock size={11} /> Daily Study Goal
              </label>
              <select id="profile-form-field-24" value={studyGoal} onChange={(e) => setStudyGoal(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition">
                {STUDY_GOALS.map((g) => <option key={g}>{g}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="profile-form-field-25" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <BookOpen size={11} /> Batch / Class
              </label>
              <input id="profile-form-field-25" value={batch} onChange={(e) => setBatch(e.target.value)} placeholder="e.g. Banking Batch 2026" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
            </div>
            <div>
              <label htmlFor="profile-form-field-26" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                <Hash size={11} /> Roll / Enrolment No.
              </label>
              <input id="profile-form-field-26" value={rollNumber} onChange={(e) => setRollNumber(e.target.value)} placeholder="e.g. GPA2026/001" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
            </div>
          </div>

          <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
            <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">Parent / Guardian Contact</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-form-field-27" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  <Users size={11} /> Parent Name
                </label>
                <input id="profile-form-field-27" value={parentName} onChange={(e) => setParentName(e.target.value)} placeholder="Guardian's name" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
              </div>
              <div>
                <label htmlFor="profile-form-field-28" className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                  <Phone size={11} /> Parent Phone
                </label>
                <input id="profile-form-field-28" value={parentPhone} onChange={(e) => setParentPhone(e.target.value)} placeholder="+91 …" type="tel" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition" />
              </div>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white font-bold text-sm transition shadow-lg shadow-slate-900/15 disabled:opacity-60 cursor-pointer"
        >
          {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </form>
    </div>
  );
}
