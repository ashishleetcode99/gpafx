"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { getAllUsers, setBanStatus, getViolationCount, getMarqueeItems, setMarqueeItems, defaultMarqueeItems, getExamCategories, setExamCategories, defaultExamCategories, getFeaturedCourses, setFeaturedCourses, defaultFeaturedCourses, getFeaturedVideos, setFeaturedVideos, defaultFeaturedVideos } from "@/utils/content-store";
import CourseCard from "@/components/CourseCard";
import { mockTestsData, GPA_YOUTUBE_CHANNEL } from "@/data/mock-data";
import { Users, GraduationCap, BookOpen, Award, Video, Search, ShieldOff, ShieldCheck, ExternalLink, Plus, Upload, BarChart3, X, Palette, Flame, Trash2, RotateCcw, Check, LayoutGrid, Radio, Megaphone, Send, Bell, RefreshCw, CheckCircle2, QrCode, Lock, Unlock, Eye, Clock, ShieldAlert } from "lucide-react";
import { fetchNotifications, broadcastNotification, deleteNotification, fetchAllUsersAdmin, banUserAdmin, fetchPaymentSettings, updatePaymentSettings, fetchMockTests, fetchTeacherSubmissions, toggleMockTestResults, fetchExamSettingsApi, updateExamSettingsApi, deleteTestAttemptApi } from "@/api/apiClient";
const TABS = ["Overview", "Students", "Teachers", "Results", "Broadcasts", "Payments", "Design"];
const DESIGN_SECTIONS = ["Exam Categories", "Courses", "Featured Videos"];
export default function AdminDashboard() {
    const { user } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    // The URL is the single source of truth for which tab is open — this is
    // what the sidebar's "Manage Students" / "Manage Teachers" / "Design"
    // links target (?tab=...). Deriving it fresh on every render (instead of
    // copying it into local state once) is what keeps a link clicked a second
    // time — or clicked while a different tab is already open — actually
    // switch the tab instead of silently doing nothing.
    const queryTab = searchParams?.get("tab");
    const tab = queryTab === "teachers" ? "Teachers" : queryTab === "students" ? "Students" : queryTab === "results" ? "Results" : (queryTab === "broadcasts" || queryTab === "notifications") ? "Broadcasts" : queryTab === "payments" ? "Payments" : queryTab === "design" ? "Design" : "Overview";
    const setTab = (t) => {
        router.push(t === "Overview" ? "/dashboard/admin" : `/dashboard/admin?tab=${t.toLowerCase()}`);
    };
    const [users, setUsers] = useState([]);
    const [query, setQuery] = useState("");
    const [banTarget, setBanTarget] = useState(null);
    const [banReason, setBanReason] = useState("");
    // Design tab — homepage content blocks, editable without touching source.
    const [designSection, setDesignSection] = useState("Exam Categories");
    const [marquee, setMarquee] = useState([]);
    const [marqueeDirty, setMarqueeDirty] = useState(false);
    const [marqueeSaved, setMarqueeSaved] = useState(false);
    const [categories, setCategories] = useState([]);
    const [categoriesDirty, setCategoriesDirty] = useState(false);
    const [categoriesSaved, setCategoriesSaved] = useState(false);
    const [courses, setCourses] = useState([]);
    const [coursesDirty, setCoursesDirty] = useState(false);
    const [coursesSaved, setCoursesSaved] = useState(false);
    const [featuredVideos, setFeaturedVideosState] = useState(() => getFeaturedVideos());
    const [videosDirty, setVideosDirty] = useState(false);
    const [videosSaved, setVideosSaved] = useState(false);

    const extractYouTubeId = (input = "") => {
        const trimmed = input.trim();
        const match = trimmed.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
        return match ? match[1] : trimmed;
    };
    const updateFeaturedVideo = (idx, field, value) => {
        setFeaturedVideosState((prev) => prev.map((v, i) => {
            if (i !== idx) return v;
            if (field === "youtubeEmbedId") {
                const ytId = extractYouTubeId(value);
                return { ...v, youtubeEmbedId: ytId, thumbnailUrl: ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : v.thumbnailUrl };
            }
            if (field === "sharedByName") {
                const name = value;
                return { ...v, sharedBy: { ...(v.sharedBy || {}), name, initial: (name.trim()[0] || "G").toUpperCase() } };
            }
            return { ...v, [field]: value };
        }));
        setVideosDirty(true);
        setVideosSaved(false);
    };
    const resetFeaturedVideos = () => {
        setFeaturedVideosState(defaultFeaturedVideos);
        setVideosDirty(true);
        setVideosSaved(false);
    };
    const saveFeaturedVideos = () => {
        setFeaturedVideos(featuredVideos);
        setVideosDirty(false);
        setVideosSaved(true);
    };

    // Enterprise Broadcast & Notification state
    const [notificationsList, setNotificationsList] = useState([]);
    const [loadingNotifs, setLoadingNotifs] = useState(false);
    const [notifForm, setNotifForm] = useState({
        title: "",
        message: "",
        category: "classes",
        targetAudience: "all",
        priority: "normal",
        actionUrl: "/study-materials",
    });
    const [broadcasting, setBroadcasting] = useState(false);

    // Payment QR & UPI Settings state
    const [paymentForm, setPaymentForm] = useState({
        upiId: "gyanprapti@upi",
        payeeName: "Gyan Prapti Academy",
        qrImageUrl: "/images/payment-qr.jpg",
        instructions: "Scan the QR code with PhonePe, GPay, or Paytm, complete the payment, and enter your 12-digit UTR / Transaction Reference ID below.",
    });
    const [savingPayment, setSavingPayment] = useState(false);
    const [paymentSaved, setPaymentSaved] = useState(false);
    const [paymentError, setPaymentError] = useState("");

    useEffect(() => {
        let active = true;
        fetchPaymentSettings().then((data) => {
            if (active && data) {
                setPaymentForm({
                    upiId: data.upiId || "gyanprapti@upi",
                    payeeName: data.payeeName || "Gyan Prapti Academy",
                    qrImageUrl: data.qrImageUrl || "/images/payment-qr.jpg",
                    instructions: data.instructions || "",
                });
            }
        });
        return () => { active = false; };
    }, []);
    const [broadcastSuccess, setBroadcastSuccess] = useState(false);

    // Admin Exam Results & Release Center state
    const [examTests, setExamTests] = useState([]);
    const [examResults, setExamResults] = useState([]);
    const [loadingResults, setLoadingResults] = useState(false);
    const [selectedResultTestId, setSelectedResultTestId] = useState("all");
    const [resultSearchQuery, setResultSearchQuery] = useState("");
    const [togglingReleaseId, setTogglingReleaseId] = useState(null);
    const [selectedResultDetail, setSelectedResultDetail] = useState(null);
    const [teacherCanReleaseResults, setTeacherCanReleaseResults] = useState(false);
    const [updatingExamPerm, setUpdatingExamPerm] = useState(false);

    const loadExamResultsData = async () => {
        setLoadingResults(true);
        try {
            const [tList, sList, examCfg] = await Promise.all([
                fetchMockTests(),
                fetchTeacherSubmissions(),
                fetchExamSettingsApi(),
            ]);
            setExamTests(Array.isArray(tList) ? tList : []);
            setExamResults(Array.isArray(sList) ? sList : []);
            setTeacherCanReleaseResults(Boolean(examCfg?.teacherCanReleaseResults));
        } catch (err) {
            console.error("Failed to load exam results:", err);
        } finally {
            setLoadingResults(false);
        }
    };

    const handleToggleTeacherReleasePerm = async () => {
        setUpdatingExamPerm(true);
        try {
            const nextVal = !teacherCanReleaseResults;
            const updated = await updateExamSettingsApi({ teacherCanReleaseResults: nextVal });
            setTeacherCanReleaseResults(Boolean(updated?.teacherCanReleaseResults));
        } catch (err) {
            alert(err?.message || "Failed to update permission");
        } finally {
            setUpdatingExamPerm(false);
        }
    };

    const handleDeleteResult = async (resultRow) => {
        if (!window.confirm(`Delete ${resultRow.candidateName || "student"}'s result for "${resultRow.testTitle}" permanently?`)) return;
        try {
            await deleteTestAttemptApi(resultRow.id);
            setExamResults((prev) => prev.filter((r) => r.id !== resultRow.id));
            if (selectedResultDetail?.id === resultRow.id) setSelectedResultDetail(null);
        } catch (err) {
            alert(err?.message || "Failed to delete student result");
        }
    };

    useEffect(() => {
        if (tab === "Results") {
            loadExamResultsData();
        }
    }, [tab]);

    const handleAdminToggleResults = async (testId, currentReleased) => {
        setTogglingReleaseId(testId);
        try {
            const nextReleased = !currentReleased;
            const res = await toggleMockTestResults(testId, nextReleased);
            if (res?.success) {
                setExamTests((prev) => prev.map((t) => (t.id === testId ? { ...t, resultsReleased: nextReleased, holdResults: !nextReleased } : t)));
                setExamResults((prev) => prev.map((r) => (r.testId === testId ? { ...r, resultsReleased: nextReleased } : r)));
            }
        } finally {
            setTogglingReleaseId(null);
        }
    };

    const loadNotifications = async () => {
        setLoadingNotifs(true);
        try {
            const res = await fetchNotifications({ role: "admin" });
            const list = Array.isArray(res) ? res : res?.data || [];
            setNotificationsList(list);
        } catch (err) {
            console.warn("Could not load notifications:", err);
        } finally {
            setLoadingNotifs(false);
        }
    };

    const handleBroadcastSubmit = async (e) => {
        e.preventDefault();
        if (!notifForm.title.trim() || !notifForm.message.trim()) return;
        setBroadcasting(true);
        try {
            const res = await broadcastNotification({
                ...notifForm,
                senderName: user?.name || "Academic Administration",
                senderRole: "admin",
            });
            if (res?.data) {
                setNotificationsList((prev) => [res.data, ...prev]);
            } else {
                loadNotifications();
            }
            setNotifForm({
                title: "",
                message: "",
                category: "classes",
                targetAudience: "all",
                priority: "normal",
                actionUrl: "/study-materials",
            });
            setBroadcastSuccess(true);
            setTimeout(() => setBroadcastSuccess(false), 5000);
        } catch (err) {
            console.error("Broadcast failed:", err);
            alert("Failed to send broadcast alert.");
        } finally {
            setBroadcasting(false);
        }
    };

    const handleDeleteBroadcast = async (notifId) => {
        if (!confirm("Are you sure you want to delete this broadcast notification?")) return;
        try {
            await deleteNotification(notifId);
            setNotificationsList((prev) => prev.filter((n) => n.id !== notifId));
        } catch (err) {
            console.error("Delete broadcast failed:", err);
        }
    };

    useEffect(() => {
        let active = true;
        async function loadAdminData() {
            const backendUsers = await fetchAllUsersAdmin();
            if (active) {
                setUsers(Array.isArray(backendUsers) && backendUsers.length > 0 ? backendUsers : getAllUsers());
            }
        }
        loadAdminData();
        setMarquee(getMarqueeItems());
        setCategories(getExamCategories());
        setCourses(getFeaturedCourses());
        loadNotifications();
        return () => { active = false; };
    }, [tab]);
    const updateMarqueeItem = (idx, field, value) => {
        setMarquee((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
        setMarqueeDirty(true);
        setMarqueeSaved(false);
    };
    const addMarqueeItem = () => {
        setMarquee((prev) => [...prev, { title: "", badge: "NEW" }]);
        setMarqueeDirty(true);
        setMarqueeSaved(false);
    };
    const removeMarqueeItem = (idx) => {
        setMarquee((prev) => prev.filter((_, i) => i !== idx));
        setMarqueeDirty(true);
        setMarqueeSaved(false);
    };
    const resetMarquee = () => {
        setMarquee(defaultMarqueeItems);
        setMarqueeDirty(true);
        setMarqueeSaved(false);
    };
    const saveMarquee = () => {
        const cleaned = marquee.filter((it) => it.title.trim());
        setMarqueeItems(cleaned);
        setMarquee(cleaned);
        setMarqueeDirty(false);
        setMarqueeSaved(true);
    };
    const updateCategory = (idx, field, value) => {
        setCategories((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
        setCategoriesDirty(true);
        setCategoriesSaved(false);
    };
    const addCategory = () => {
        setCategories((prev) => [...prev, { label: "", description: "", path: "/courses" }]);
        setCategoriesDirty(true);
        setCategoriesSaved(false);
    };
    const removeCategory = (idx) => {
        setCategories((prev) => prev.filter((_, i) => i !== idx));
        setCategoriesDirty(true);
        setCategoriesSaved(false);
    };
    const resetCategories = () => {
        setCategories(defaultExamCategories);
        setCategoriesDirty(true);
        setCategoriesSaved(false);
    };
    const saveCategories = () => {
        const cleaned = categories.filter((it) => it.label.trim());
        setExamCategories(cleaned);
        setCategories(cleaned);
        setCategoriesDirty(false);
        setCategoriesSaved(true);
    };
    // Price/originalPrice are edited in plain rupees but stored in paise
    // (matching CourseCard, which divides by 100 to display "₹999").
    const updateCourse = (idx, field, value) => {
        setCourses((prev) => prev.map((c, i) => {
            if (i !== idx)
                return c;
            if (field === "lessons")
                return { ...c, lessons: Number(value) || 0 };
            if (field === "rating")
                return { ...c, rating: Number(value) || 0 };
            if (field === "price")
                return { ...c, price: Math.round((Number(value) || 0) * 100) };
            if (field === "originalPrice")
                return { ...c, originalPrice: Math.round((Number(value) || 0) * 100) };
            return { ...c, [field]: value };
        }));
        setCoursesDirty(true);
        setCoursesSaved(false);
    };
    const addCourse = () => {
        setCourses((prev) => [
            ...prev,
            {
                id: `course_${Date.now()}`,
                slug: "",
                category: "General",
                title: "",
                description: "",
                duration: "",
                lessons: 8,
                rating: 4.9,
                price: 99900,
                originalPrice: 199900,
            },
        ]);
        setCoursesDirty(true);
        setCoursesSaved(false);
    };
    const removeCourse = (idx) => {
        setCourses((prev) => prev.filter((_, i) => i !== idx));
        setCoursesDirty(true);
        setCoursesSaved(false);
    };
    const resetCourses = () => {
        setCourses(defaultFeaturedCourses);
        setCoursesDirty(true);
        setCoursesSaved(false);
    };
    const saveCourses = () => {
        const cleaned = courses.filter((c) => c.title.trim());
        setFeaturedCourses(cleaned);
        setCourses(cleaned);
        setCoursesDirty(false);
        setCoursesSaved(true);
    };
    const students = users.filter((u) => u.role === "student");
    const teachers = users.filter((u) => u.role === "teacher");
    const bannedCount = users.filter((u) => u.banned).length;
    const toggleBan = async (target) => {
        if (target.banned) {
            const res = await banUserAdmin(target.id, false);
            if (res && res.success === false) {
                alert(res.message || "Unable to restore user.");
                return;
            }
            setUsers((prev) => prev.map((u) => (u.id === target.id ? { ...u, banned: false, banReason: undefined } : u)));
            setBanStatus(target.id, false);
            return;
        }
        setBanReason("");
        setBanTarget(target);
    };
    const confirmBan = async () => {
        if (!banTarget)
            return;
        const reason = banReason.trim() || "Violation of platform policy";
        const res = await banUserAdmin(banTarget.id, true, reason);
        if (res && res.success === false) {
            alert(res.message || "Unable to suspend user.");
            setBanTarget(null);
            return;
        }
        setUsers((prev) => prev.map((u) => (u.id === banTarget.id ? { ...u, banned: true, banReason: reason } : u)));
        setBanStatus(banTarget.id, true, reason);
        setBanTarget(null);
    };
    const roster = (list) => list.filter((u) => u.name.toLowerCase().includes(query.toLowerCase()) || u.email.toLowerCase().includes(query.toLowerCase()));
    return (<div className="max-w-6xl mx-auto pb-14">
      {/* Command Center Header */}
      <div className="rounded-2xl bg-[#07162c] text-white p-6 sm:p-7 mb-6 relative overflow-hidden border border-slate-800 shadow-lg">
        <div className="absolute inset-0 bg-grid-subtle opacity-20 pointer-events-none" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-rose-400">System Administration · {user?.name}</p>
            <h1 className="text-xl sm:text-2xl font-black text-white mt-1 tracking-tight">Platform Command Center</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            {["Manage Courses", "Create Course", "Upload Notes", "Analytics"].map((label, i) => (<Link key={label} href={["/dashboard/admin/manage-courses", "/dashboard/admin/create-course", "/dashboard/admin/upload-notes", "/dashboard/admin/analytics"][i]} className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white transition">
                {[<BookOpen key="a" size={12}/>, <Plus key="b" size={12}/>, <Upload key="c" size={12}/>, <BarChart3 key="d" size={12}/>][i]}
                {label}
              </Link>))}
          </div>
        </div>
      </div>

      {/* Tabs — Design isn't listed here; it's reachable from the sidebar link only */}
      <div className="flex flex-wrap gap-4 sm:gap-6 border-b border-slate-200 dark:border-slate-800 mb-6">
        {TABS.filter((t) => t !== "Design").map((t) => (<button key={t} onClick={() => setTab(t)} className={`pb-3 text-xs font-bold border-b-2 transition ${tab === t ? "border-[#991b1b] text-slate-900 dark:text-white" : "border-transparent text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"}`}>
            {t}
          </button>))}
      </div>

      {tab === "Overview" && (<div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
                { label: "Students", value: students.length, icon: <GraduationCap size={15} className="text-blue-600 dark:text-blue-400"/> },
                { label: "Teachers", value: teachers.length, icon: <Users size={15} className="text-emerald-600 dark:text-emerald-400"/> },
                { label: "Mock Tests", value: mockTestsData.length, icon: <Award size={15} className="text-amber-600 dark:text-amber-400"/> },
                { label: "Suspended", value: bannedCount, icon: <ShieldOff size={15} className="text-red-600 dark:text-red-400"/> },
            ].map((s) => (<div key={s.label} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs hover:shadow-md transition-all">
                <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                  <span className="text-[10px] font-bold uppercase tracking-wider">{s.label}</span>
                  {s.icon}
                </div>
                <div className="text-2xl font-mono font-black text-slate-900 dark:text-white mt-1.5">{s.value}</div>
              </div>))}
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Recently Registered</p>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {users.slice(0, 6).map((u) => (<div key={u.id} className="flex items-center gap-3 px-4 py-2.5 text-xs">
                  <img src={u.avatar} alt="" className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800"/>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{u.name}</span>
                  <span className="text-slate-400">{u.email}</span>
                  <span className="ml-auto text-[10px] font-bold uppercase text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5">{u.role}</span>
                  {u.banned && <span className="text-[10px] font-bold text-red-600 dark:text-red-400">Suspended</span>}
                </div>))}
              {users.length === 0 && <p className="px-4 py-6 text-center text-xs text-slate-400">No users registered yet.</p>}
            </div>
          </div>

          <a href={GPA_YOUTUBE_CHANNEL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-red-600 dark:hover:text-red-400 transition">
            <Video size={13}/> Official YouTube Channel <ExternalLink size={11}/>
          </a>
        </div>)}

      {(tab === "Students" || tab === "Teachers") && (<div className="space-y-4">
          <div className="relative max-w-sm">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"/>
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Search ${tab.toLowerCase()}...`} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent pl-8 pr-3 py-2 text-xs outline-none focus:border-red-500 transition"/>
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-x-auto">
            <table className="w-full text-xs min-w-[560px]">
              <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-400">
                <tr>
                  <th className="text-left font-bold uppercase tracking-wider px-4 py-2.5">Name</th>
                  <th className="text-left font-bold uppercase tracking-wider px-4 py-2.5">Email</th>
                  {tab === "Students" && <th className="text-left font-bold uppercase tracking-wider px-4 py-2.5">Violations</th>}
                  <th className="text-left font-bold uppercase tracking-wider px-4 py-2.5">Status</th>
                  <th className="text-right font-bold uppercase tracking-wider px-4 py-2.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {roster(tab === "Students" ? students : teachers).map((u) => {
                const violations = getViolationCount(u.id);
                return (<tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/50 transition">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
                          <img src={u.avatar} alt="" className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800"/>
                          <span className="font-bold text-slate-800 dark:text-slate-200">{u.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-slate-500">{u.email}</td>
                      {tab === "Students" && (<td className="px-4 py-2.5">
                          {violations > 0 ? <span className="font-bold text-amber-600 dark:text-amber-400">{violations} flagged</span> : <span className="text-slate-400">—</span>}
                        </td>)}
                      <td className="px-4 py-2.5">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${u.banned ? "bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400" : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"}`}>
                          {u.banned ? `Suspended${u.banReason ? ` — ${u.banReason}` : ""}` : "Active"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button onClick={() => toggleBan(u)} className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${u.banned
                        ? "border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10"
                        : "border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"}`}>
                          {u.banned ? <ShieldCheck size={12}/> : <ShieldOff size={12}/>} {u.banned ? "Unban" : "Ban"}
                        </button>
                      </td>
                    </tr>);
            })}
                {roster(tab === "Students" ? students : teachers).length === 0 && (<tr><td colSpan={5} className="px-4 py-8 text-center text-slate-400 font-semibold">No {tab.toLowerCase()} found.</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>)}

      {/* ── Enterprise Broadcast & Alert Dispatcher (MNC Grade) ── */}
      {tab === "Broadcasts" && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1">
                <Radio size={14} className="text-red-500 animate-pulse" /> Multi-Channel Broadcast Center
              </p>
              <h2 className="text-xl font-black text-slate-900 dark:text-white">
                Platform Notifications &amp; Student Alerts
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Dispatch instant alerts for live classes, test papers, study materials, and faculty notices across web and mobile.
              </p>
            </div>
            <button
              onClick={loadNotifications}
              disabled={loadingNotifs}
              className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition shadow-2xs disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw size={13} className={loadingNotifs ? "animate-spin" : ""} />
              <span>Refresh Live Feed</span>
            </button>
          </div>

          {broadcastSuccess && (
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center gap-3 animate-fadeIn">
              <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                Broadcast notification dispatched successfully to all targeted accounts!
              </div>
            </div>
          )}

          {/* Quick Broadcast Composer */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 md:p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Megaphone size={16} className="text-red-600" />
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Compose New Live Broadcast
              </h3>
            </div>

            {/* Quick Templates */}
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 mb-2">
                Quick 1-Click Templates
              </p>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    title: "Live Class Starting Soon",
                    cat: "classes",
                    msg: "Live interactive class on Quantitative Aptitude begins at 5:00 PM. Keep your notes ready!",
                    url: "/courses",
                  },
                  {
                    title: "New Mock Exam Released",
                    cat: "exams",
                    msg: "SBI PO 2026 Prelims All-India Mock Paper 05 is now live. Complete before Sunday midnight.",
                    url: "/mock-tests",
                  },
                  {
                    title: "New Study Materials Uploaded",
                    cat: "materials",
                    msg: "Comprehensive CSAT Formula & Shortcut Cheat Sheet is now available in the E-Library.",
                    url: "/study-materials",
                  },
                  {
                    title: "Academy Advisory Notice",
                    cat: "notices",
                    msg: "Scheduled server maintenance on Saturday from 2:00 AM to 4:00 AM. Plan test attempts accordingly.",
                    url: "/about",
                  },
                ].map((tpl) => (
                  <button
                    key={tpl.title}
                    type="button"
                    onClick={() =>
                      setNotifForm((prev) => ({
                        ...prev,
                        title: tpl.title,
                        category: tpl.cat,
                        message: tpl.msg,
                        actionUrl: tpl.url,
                      }))
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/40 hover:text-red-600 text-[11px] font-bold text-slate-600 dark:text-slate-300 transition border border-transparent hover:border-red-200 dark:hover:border-red-900 cursor-pointer"
                  >
                    + {tpl.title}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleBroadcastSubmit} className="space-y-4 pt-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Notification Headline *
                  </label>
                  <input
                    type="text"
                    required
                    value={notifForm.title}
                    onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                    placeholder="e.g. Live Class Alert: CSAT Masterclass at 5 PM"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent px-3.5 py-2 text-xs font-semibold outline-none focus:border-red-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Direct Action Link / Destination
                  </label>
                  <input
                    type="text"
                    value={notifForm.actionUrl}
                    onChange={(e) => setNotifForm({ ...notifForm, actionUrl: e.target.value })}
                    placeholder="/study-materials or /mock-tests"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent px-3.5 py-2 text-xs font-semibold outline-none focus:border-red-500 transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Alert Message &amp; Instructions *
                </label>
                <textarea
                  required
                  rows={2}
                  value={notifForm.message}
                  onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })}
                  placeholder="Provide clear details for students or teachers regarding timings, topics, or instructions..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-transparent px-3.5 py-2 text-xs font-medium outline-none focus:border-red-500 transition resize-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={notifForm.category}
                    onChange={(e) => setNotifForm({ ...notifForm, category: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold outline-none focus:border-red-500 transition"
                  >
                    <option value="classes">Classes &amp; Lectures</option>
                    <option value="exams">Exams &amp; Mock Tests</option>
                    <option value="materials">Study Materials</option>
                    <option value="notices">Official Notices &amp; CRM</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Target Audience
                  </label>
                  <select
                    value={notifForm.targetAudience}
                    onChange={(e) => setNotifForm({ ...notifForm, targetAudience: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold outline-none focus:border-red-500 transition"
                  >
                    <option value="all">All Platform Users (Students + Teachers)</option>
                    <option value="students">Students Only</option>
                    <option value="teachers">Teachers &amp; Faculty Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Delivery Priority
                  </label>
                  <select
                    value={notifForm.priority}
                    onChange={(e) => setNotifForm({ ...notifForm, priority: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-bold outline-none focus:border-red-500 transition"
                  >
                    <option value="normal">Normal Priority</option>
                    <option value="high">High Priority</option>
                    <option value="urgent">Urgent / Red Alert</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={broadcasting}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-black shadow-lg shadow-red-600/25 transition hover:scale-105 active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  <Send size={13} />
                  <span>{broadcasting ? "Broadcasting..." : "Broadcast Alert to Platform"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* Active Broadcasts History & Log */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell size={15} className="text-slate-500" />
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Broadcast Delivery Log ({notificationsList.length})
                </h3>
              </div>
              <span className="text-[10px] font-bold text-slate-400">
                Live Enterprise Delivery
              </span>
            </div>

            {loadingNotifs ? (
              <div className="p-8 text-center text-xs font-semibold text-slate-400">
                Loading notifications feed...
              </div>
            ) : notificationsList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400 font-semibold">
                No active notifications found.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {notificationsList.map((notif) => (
                  <div
                    key={notif.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                            notif.priority === "urgent"
                              ? "bg-red-500 text-white"
                              : notif.priority === "high"
                              ? "bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {notif.priority || "normal"}
                        </span>
                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400">
                          {notif.category}
                        </span>
                        <span className="text-[9px] font-bold text-slate-400">
                          Target: {notif.targetAudience}
                        </span>
                        <span className="text-[9px] text-slate-400">
                          • by {notif.senderName} ({notif.senderRole})
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {notif.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                        {notif.message}
                      </p>
                      {notif.actionUrl && (
                        <p className="text-[10px] text-red-600 dark:text-red-400 font-semibold">
                          Action: {notif.actionUrl}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() => handleDeleteBroadcast(notif.id)}
                        className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition cursor-pointer"
                        title="Delete Broadcast"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "Design" && (<div className="space-y-6 max-w-3xl">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1">
              <Palette size={12}/> Homepage Content
            </p>
            <p className="text-xs text-slate-500">
              Pick a block below to edit — no code changes needed.
            </p>
          </div>

          {/* Sub-tabs — more homepage blocks can be added here over time */}
          <div className="flex gap-2">
            {DESIGN_SECTIONS.map((s) => (<button key={s} onClick={() => setDesignSection(s)} className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${designSection === s
                    ? "bg-slate-900 dark:bg-red-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"}`}>
                {s}
              </button>))}
          </div>

          {designSection === "Ticker" && (<>
          <p className="text-xs text-slate-500 -mt-2">
            The scrolling strip under the homepage hero.
          </p>

          {/* Live preview, matching the actual homepage strip */}
          <div className="rounded-xl overflow-hidden border border-slate-800">
            <div className="py-3 bg-slate-900 text-white overflow-x-auto">
              <div className="flex w-max gap-8 px-4">
                {marquee.length === 0 && (<span className="text-xs text-slate-500 font-semibold">No items — add one below.</span>)}
                {marquee.map((item, i) => (<div key={i} className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider whitespace-nowrap">
                    <Flame size={13} className="text-red-500"/>
                    <span>{item.title || "…"}</span>
                    {item.badge && (<span className="px-2 py-0.5 rounded-full bg-red-600/30 border border-red-500/50 text-red-300 text-[9px] font-black">
                        {item.badge}
                      </span>)}
                  </div>))}
              </div>
            </div>
          </div>

          {/* Editable rows */}
          <div className="space-y-2">
            {marquee.map((item, idx) => (<div key={idx} className="flex items-center gap-2">
                <input value={item.title} onChange={(e) => updateMarqueeItem(idx, "title", e.target.value)} placeholder="e.g. BANKING (SBI & IBPS PO)" className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition"/>
                <input value={item.badge} onChange={(e) => updateMarqueeItem(idx, "badge", e.target.value)} placeholder="Badge" className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition uppercase"/>
                <button onClick={() => removeMarqueeItem(idx)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition shrink-0" aria-label="Remove item">
                  <Trash2 size={14}/>
                </button>
              </div>))}
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex gap-2">
              <button onClick={addMarqueeItem} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-red-400 dark:hover:border-red-500/50 transition">
                <Plus size={13}/> Add Item
              </button>
              <button onClick={resetMarquee} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 transition">
                <RotateCcw size={13}/> Reset to Default
              </button>
            </div>

            <button onClick={saveMarquee} disabled={!marqueeDirty} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition">
              {marqueeSaved ? <><Check size={13}/> Saved</> : "Save Changes"}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">Changes go live on the homepage as soon as you save.</p>
          </>)}

          {designSection === "Exam Categories" && (<>
          <p className="text-xs text-slate-500 -mt-2">
            The "Choose your target exam path" cards on the homepage.
          </p>

          {/* Live preview cards, matching the actual homepage grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            {categories.length === 0 && (<p className="text-xs text-slate-400 sm:col-span-2">No categories — add one below.</p>)}
            {categories.map((cat, i) => (<div key={i} className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="w-9 h-9 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 flex items-center justify-center">
                    <LayoutGrid size={16} className="text-red-500"/>
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 px-2 py-0.5 rounded-full bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700/50">
                    Verified Track
                  </span>
                </div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">{cat.label || "…"}</h4>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">{cat.description || "No description yet."}</p>
              </div>))}
          </div>

          {/* Editable rows */}
          <div className="space-y-3">
            {categories.map((cat, idx) => (<div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input value={cat.label} onChange={(e) => updateCategory(idx, "label", e.target.value)} placeholder="e.g. Banking Exams" className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs font-bold outline-none focus:border-red-500 transition"/>
                  <button onClick={() => removeCategory(idx)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition shrink-0" aria-label="Remove category">
                    <Trash2 size={14}/>
                  </button>
                </div>
                <textarea value={cat.description} onChange={(e) => updateCategory(idx, "description", e.target.value)} placeholder="Short description shown on the card..." rows={2} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition resize-none"/>
                <input value={cat.path} onChange={(e) => updateCategory(idx, "path", e.target.value)} placeholder="/courses?category=banking" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] font-mono text-slate-500 outline-none focus:border-red-500 transition"/>
              </div>))}
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex gap-2">
              <button onClick={addCategory} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-red-400 dark:hover:border-red-500/50 transition">
                <Plus size={13}/> Add Category
              </button>
              <button onClick={resetCategories} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 transition">
                <RotateCcw size={13}/> Reset to Default
              </button>
            </div>

            <button onClick={saveCategories} disabled={!categoriesDirty} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition">
              {categoriesSaved ? <><Check size={13}/> Saved</> : "Save Changes"}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">Changes go live on the homepage as soon as you save.</p>
          </>)}

          {designSection === "Courses" && (<>
          <p className="text-xs text-slate-500 -mt-2">
            The "Our best-selling courses" cards on the homepage. Prices are in ₹ (rupees).
          </p>

          {/* Live preview — the exact CourseCard used on the homepage */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.length === 0 && (<p className="text-xs text-slate-400 sm:col-span-2 lg:col-span-3">No courses — add one below.</p>)}
            {courses.map((c) => (<div key={c.id} className="scale-90 origin-top-left -mb-8">
                <CourseCard course={c}/>
              </div>))}
          </div>

          {/* Editable rows */}
          <div className="space-y-3">
            {courses.map((c, idx) => (<div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                <div className="flex items-center gap-2">
                  <input value={c.title} onChange={(e) => updateCourse(idx, "title", e.target.value)} placeholder="Course title" className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs font-bold outline-none focus:border-red-500 transition"/>
                  <input value={c.category} onChange={(e) => updateCourse(idx, "category", e.target.value)} placeholder="Category" className="w-28 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition"/>
                  <button onClick={() => removeCourse(idx)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 transition shrink-0" aria-label="Remove course">
                    <Trash2 size={14}/>
                  </button>
                </div>
                <textarea value={c.description} onChange={(e) => updateCourse(idx, "description", e.target.value)} placeholder="Short description shown on the card..." rows={2} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition resize-none"/>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <input value={c.duration} onChange={(e) => updateCourse(idx, "duration", e.target.value)} placeholder="6 Weeks (24 Lectures)" className="col-span-2 sm:col-span-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] outline-none focus:border-red-500 transition"/>
                  <input type="number" min={1} value={c.lessons} onChange={(e) => updateCourse(idx, "lessons", e.target.value)} placeholder="Lectures" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] outline-none focus:border-red-500 transition"/>
                  <input type="number" min={0} max={5} step={0.05} value={c.rating} onChange={(e) => updateCourse(idx, "rating", e.target.value)} placeholder="Rating" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] outline-none focus:border-red-500 transition"/>
                  <input type="number" min={0} value={c.price / 100} onChange={(e) => updateCourse(idx, "price", e.target.value)} placeholder="Price ₹" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] outline-none focus:border-red-500 transition"/>
                  <input type="number" min={0} value={c.originalPrice / 100} onChange={(e) => updateCourse(idx, "originalPrice", e.target.value)} placeholder="Strike-through ₹" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] outline-none focus:border-red-500 transition"/>
                </div>
                <input value={c.slug} onChange={(e) => updateCourse(idx, "slug", e.target.value)} placeholder="course-slug — must match an existing /courses/[slug] page" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-[11px] font-mono text-slate-500 outline-none focus:border-red-500 transition"/>
              </div>))}
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex gap-2">
              <button onClick={addCourse} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-red-400 dark:hover:border-red-500/50 transition">
                <Plus size={13}/> Add Course
              </button>
              <button onClick={resetCourses} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 transition">
                <RotateCcw size={13}/> Reset to Default
              </button>
            </div>

            <button onClick={saveCourses} disabled={!coursesDirty} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition">
              {coursesSaved ? <><Check size={13}/> Saved</> : "Save Changes"}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">Changes go live on the homepage as soon as you save. The "Enroll Now" link uses the slug — keep it pointing at a real course page.</p>
          </>)}

          {designSection === "Featured Videos" && (<>
          <p className="text-xs text-slate-500">
            Manage the 3 Featured Video Lectures shown on the homepage. Paste any YouTube URL or Video ID and update the headline, category, tagline, and description.
          </p>
          <div className="space-y-4">
            {featuredVideos.slice(0, 3).map((v, idx) => (
              <div key={v.id || idx} className="rounded-xl border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                <div className="flex flex-col sm:flex-row gap-4">
                  <div className="w-full sm:w-44 aspect-video rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-200 dark:border-slate-700">
                    {v.youtubeEmbedId ? (
                      <img src={`https://i.ytimg.com/vi/${v.youtubeEmbedId}/hqdefault.jpg`} alt={v.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400">No Video ID</div>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    <input value={v.title} onChange={(e) => updateFeaturedVideo(idx, "title", e.target.value)} placeholder="Video Headline / Title" className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs font-bold outline-none focus:border-red-500 transition" />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input value={v.category || ""} onChange={(e) => updateFeaturedVideo(idx, "category", e.target.value)} placeholder="Category (e.g. Placement Prep)" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition" />
                      <input value={v.badge || ""} onChange={(e) => updateFeaturedVideo(idx, "badge", e.target.value)} placeholder="Badge (e.g. MASTERCLASS)" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition" />
                      <input value={v.sharedBy?.name || ""} onChange={(e) => updateFeaturedVideo(idx, "sharedByName", e.target.value)} placeholder="Instructor Name" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition" />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input value={v.tagline || ""} onChange={(e) => updateFeaturedVideo(idx, "tagline", e.target.value)} placeholder="Tagline (e.g. LIVE 08:00 PM • Basic to Advance)" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition" />
                      <input value={v.youtubeEmbedId || ""} onChange={(e) => updateFeaturedVideo(idx, "youtubeEmbedId", e.target.value)} placeholder="YouTube URL or Video ID (e.g. rfscVS0vtbw)" className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs font-mono outline-none focus:border-red-500 transition" />
                    </div>
                    <textarea value={v.description || ""} onChange={(e) => updateFeaturedVideo(idx, "description", e.target.value)} placeholder="Short description..." rows={2} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition resize-none" />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <button onClick={resetFeaturedVideos} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-500 hover:border-slate-400 dark:hover:border-slate-500 transition">
              <RotateCcw size={13}/> Reset to Default
            </button>
            <button onClick={saveFeaturedVideos} disabled={!videosDirty} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition">
              {videosSaved ? <><Check size={13}/> Saved</> : "Save Changes"}
            </button>
          </div>
          </>)}
        </div>)}

      {tab === "Payments" && (
        <div className="mt-6 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">Payment QR &amp; UPI Settings</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Manage the live UPI QR code and payment instructions shown to students during course checkout.
                  </p>
                </div>
              </div>
              {paymentSaved && (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-3 py-1.5 rounded-full">
                  <CheckCircle2 className="w-4 h-4" /> Saved to live checkout
                </span>
              )}
            </div>

            {paymentError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                {paymentError}
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 flex flex-col items-center justify-center p-6 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                  Live Checkout QR Preview
                </p>
                <div className="w-56 h-56 rounded-2xl bg-white p-3 border border-slate-200 shadow-sm flex items-center justify-center overflow-hidden">
                  {paymentForm.qrImageUrl ? (
                    <img
                      src={paymentForm.qrImageUrl}
                      alt="GPA Payment QR Code"
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-slate-400">No QR image set</span>
                  )}
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">{paymentForm.payeeName || "Gyan Prapti Academy"}</p>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400">{paymentForm.upiId || "gyanprapti@upi"}</p>

                <label className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer hover:opacity-90 transition">
                  <Upload className="w-4 h-4" />
                  Upload New QR Image
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      if (file.size > 2 * 1024 * 1024) {
                        setPaymentError("QR image must be under 2 MB.");
                        return;
                      }
                      setPaymentError("");
                      const reader = new FileReader();
                      reader.onload = () => {
                        if (typeof reader.result === "string") {
                          setPaymentForm((prev) => ({ ...prev, qrImageUrl: reader.result }));
                          setPaymentSaved(false);
                        }
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
              </div>

              <form
                className="lg:col-span-7 space-y-4"
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingPayment(true);
                  setPaymentError("");
                  setPaymentSaved(false);
                  try {
                    const res = await updatePaymentSettings(paymentForm);
                    if (res?.success) {
                      setPaymentSaved(true);
                    } else {
                      setPaymentError(res?.message || "Failed to update payment settings.");
                    }
                  } catch (err) {
                    setPaymentError(err?.message || "Failed to update payment settings.");
                  } finally {
                    setSavingPayment(false);
                  }
                }}
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Payee Name
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentForm.payeeName}
                    onChange={(e) => {
                      setPaymentForm((prev) => ({ ...prev, payeeName: e.target.value }));
                      setPaymentSaved(false);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                    placeholder="Gyan Prapti Academy"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    UPI ID
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentForm.upiId}
                    onChange={(e) => {
                      setPaymentForm((prev) => ({ ...prev, upiId: e.target.value }));
                      setPaymentSaved(false);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-slate-900 dark:text-white"
                    placeholder="gyanprapti@upi"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    QR Image URL or Data URI
                  </label>
                  <input
                    type="text"
                    required
                    value={paymentForm.qrImageUrl}
                    onChange={(e) => {
                      setPaymentForm((prev) => ({ ...prev, qrImageUrl: e.target.value }));
                      setPaymentSaved(false);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-900 dark:text-white"
                    placeholder="/images/payment-qr.jpg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Checkout Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={paymentForm.instructions}
                    onChange={(e) => {
                      setPaymentForm((prev) => ({ ...prev, instructions: e.target.value }));
                      setPaymentSaved(false);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                    placeholder="Instructions shown to students..."
                  />
                </div>

                <div className="pt-2 flex items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold disabled:opacity-60 transition"
                  >
                    <Check className="w-4 h-4" />
                    {savingPayment ? "Saving..." : "Save Payment Settings"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentForm((prev) => ({ ...prev, qrImageUrl: "/images/payment-qr.jpg" }));
                      setPaymentSaved(false);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset to Default QR
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {tab === "Results" && (() => {
        const filteredResults = examResults.filter((r) => {
          const matchesTest = selectedResultTestId === "all" || r.testId === selectedResultTestId;
          const q = resultSearchQuery.trim().toLowerCase();
          const parentTest = examTests.find((t) => t.id === r.testId);
          const testCode = (parentTest?.testCode || r.testId || "").toLowerCase();
          const matchesSearch = !q ||
            (r.candidateName || r.name || "").toLowerCase().includes(q) ||
            (r.candidateEmail || r.email || "").toLowerCase().includes(q) ||
            (r.rollNo || "").toLowerCase().includes(q) ||
            (r.testTitle || "").toLowerCase().includes(q) ||
            testCode.includes(q);
          return matchesTest && matchesSearch;
        });
        const activeTestObj = selectedResultTestId !== "all" ? examTests.find((t) => t.id === selectedResultTestId) : null;
        const heldTestsCount = examTests.filter((t) => t.resultsReleased !== true).length;
        const releasedTestsCount = examTests.filter((t) => t.resultsReleased === true).length;

        return (
          <div className="mt-6 space-y-6">
            {/* KPI Summary Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Total Tests Conducted", val: examTests.length, color: "text-blue-700 dark:text-blue-400" },
                { label: "Total Student Results", val: examResults.length, color: "text-emerald-700 dark:text-emerald-400" },
                { label: "Pending Result Release", val: heldTestsCount, color: "text-amber-600 dark:text-amber-400" },
                { label: "Released to Students", val: releasedTestsCount, color: "text-[#991b1b] dark:text-red-400" },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{kpi.label}</p>
                  <p className={`mt-1 text-2xl font-black ${kpi.color}`}>{kpi.val}</p>
                </div>
              ))}
            </div>

            {/* Admin Faculty Permission Toggle Card */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  teacherCanReleaseResults ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600" : "bg-amber-50 dark:bg-amber-950/50 text-amber-600"
                }`}>
                  {teacherCanReleaseResults ? <Unlock size={18} /> : <Lock size={18} />}
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    Faculty Result Release Permission ({teacherCanReleaseResults ? "Enabled" : "Admin-Only"})
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {teacherCanReleaseResults
                      ? "Faculty members are permitted to release or hold exam results. Only Admin can delete results."
                      : "Results stay held until Admin enables release permission or Admin directly releases them."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={updatingExamPerm}
                onClick={handleToggleTeacherReleasePerm}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition shadow-xs ${
                  teacherCanReleaseResults
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : "bg-[#072167] hover:bg-[#0b2e8a] text-white"
                }`}
              >
                {updatingExamPerm ? "Updating..." : teacherCanReleaseResults ? "Enabled for Teachers (Click to Lock)" : "Enable Release for Teachers"}
              </button>
            </div>

            {/* Control Header + Test Filter + Release Toggle */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Award size={18} className="text-[#991b1b]" /> Examination Results &amp; Release Control
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Inspect complete student scorecards, Q-by-Q response sheets, and release or hold results. Students see their marks &amp; solution keys only after release.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={loadExamResultsData}
                  disabled={loadingResults}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                >
                  <RefreshCw size={13} className={loadingResults ? "animate-spin" : ""} /> Refresh Results
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="md:col-span-5 relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={resultSearchQuery}
                    onChange={(e) => setResultSearchQuery(e.target.value)}
                    placeholder="Search student name, email, roll no, or test..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs outline-none focus:border-[#072167]"
                  />
                </div>
                <div className="md:col-span-4">
                  <select
                    value={selectedResultTestId}
                    onChange={(e) => setSelectedResultTestId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold outline-none focus:border-[#072167]"
                  >
                    <option value="all">All Mock Tests ({examTests.length})</option>
                    {examTests.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title} — {t.resultsReleased === true ? "Released" : "Held"}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-3 flex justify-end">
                  {activeTestObj && (
                    <button
                      type="button"
                      disabled={togglingReleaseId === activeTestObj.id}
                      onClick={() => handleAdminToggleResults(activeTestObj.id, activeTestObj.resultsReleased === true)}
                      className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition ${
                        activeTestObj.resultsReleased === true
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-200"
                          : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm"
                      }`}
                    >
                      {activeTestObj.resultsReleased === true ? <Lock size={13} className="text-amber-500" /> : <Unlock size={13} />}
                      {activeTestObj.resultsReleased === true ? "Released (Hold Results)" : "Release Results Now"}
                    </button>
                  )}
                </div>
              </div>

              {/* Per-Test Quick Release Bar */}
              <div className="flex flex-wrap gap-2 pt-1">
                {examTests.map((t) => {
                  const isReleased = t.resultsReleased === true;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={togglingReleaseId === t.id}
                      onClick={() => handleAdminToggleResults(t.id, isReleased)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-bold border transition ${
                        isReleased
                          ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                          : "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-100"
                      }`}
                      title={isReleased ? "Click to Hold results from students" : "Click to Release results to students"}
                    >
                      {isReleased ? <Unlock size={11} /> : <Lock size={11} />}
                      <span className="max-w-[180px] truncate">{t.title}</span>
                      <span className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/70 text-[10px]">
                        {isReleased ? "RELEASED" : "HELD"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Submissions Table */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      {["Student", "Roll No", "Exam Paper", "Net Score", "Correct / Wrong", "Accuracy", "Warnings", "Student Visibility", "Action"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left font-bold text-slate-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredResults.length === 0 ? (
                      <tr>
                        <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                          No student test results recorded yet. Once students submit tests, full scorecards appear here immediately.
                        </td>
                      </tr>
                    ) : (
                      filteredResults.map((r, idx) => {
                        const parentTest = examTests.find((t) => t.id === r.testId);
                        const isReleased = parentTest ? parentTest.resultsReleased === true : r.resultsReleased === true;
                        return (
                          <tr key={r.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition">
                            <td className="px-4 py-3">
                              <p className="font-bold text-slate-900 dark:text-white">{r.candidateName || r.name}</p>
                              <p className="text-[11px] text-slate-400">{r.candidateEmail || r.email}</p>
                            </td>
                            <td className="px-4 py-3 font-mono text-slate-500">{r.rollNo}</td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-slate-700 dark:text-slate-200 max-w-[200px] truncate">{r.testTitle}</p>
                              <p className="text-[10px] font-mono text-blue-600 dark:text-blue-400">{parentTest?.testCode || r.testId}</p>
                            </td>
                            <td className="px-4 py-3 font-black text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {Number(r.score ?? r.marks ?? 0).toFixed(2)} / {r.totalMarks || 100}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className="text-emerald-600 font-bold">{r.correctCount ?? 0}✓</span>
                              {" / "}
                              <span className="text-red-500 font-bold">{r.wrongCount ?? 0}✗</span>
                            </td>
                            <td className="px-4 py-3 font-mono font-bold text-slate-700 dark:text-slate-300">{r.accuracy ?? 0}%</td>
                            <td className="px-4 py-3">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                (r.warnings || r.violations || 0) > 0 ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-700"
                              }`}>
                                {r.warnings ?? r.violations ?? 0}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                                isReleased
                                  ? "bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300"
                                  : "bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300"
                              }`}>
                                {isReleased ? <Unlock size={10} /> : <Lock size={10} />}
                                {isReleased ? "Released" : "Held (Admin/Faculty Only)"}
                              </span>
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedResultDetail(r)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#072167] hover:bg-[#0b2e8a] text-white text-[11px] font-bold transition"
                                >
                                  <Eye size={12} /> View Full Result
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteResult(r)}
                                  title="Delete Result (Admin Only)"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 border border-red-200 dark:border-red-900 text-[11px] font-bold transition"
                                >
                                  <Trash2 size={12} /> Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Full Candidate Result & Response Modal */}
            {selectedResultDetail && (() => {
              const parentTest = examTests.find((t) => t.id === selectedResultDetail.testId) || mockTestsData.find((t) => t.id === selectedResultDetail.testId);
              const questionsList = parentTest?.questions || [];
              const selMap = selectedResultDetail.selectedAnswers || selectedResultDetail.answers || {};
              return (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4" onClick={() => setSelectedResultDetail(null)}>
                  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
                    <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/40">
                      <div>
                        <h3 className="text-base font-black text-slate-900 dark:text-white">
                          {selectedResultDetail.candidateName} — Detailed Answer Sheet
                        </h3>
                        <p className="text-xs text-slate-500">
                          {selectedResultDetail.testTitle} · Roll: {selectedResultDetail.rollNo} · {selectedResultDetail.candidateEmail}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-black">
                          Score: {Number(selectedResultDetail.score ?? 0).toFixed(2)} / {selectedResultDetail.totalMarks}
                        </span>
                        <button type="button" onClick={() => setSelectedResultDetail(null)} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-700">
                          <X size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="p-6 overflow-y-auto space-y-5 text-xs">
                      {Array.isArray(selectedResultDetail.sectionResults) && selectedResultDetail.sectionResults.length > 0 && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                          <div className="bg-slate-100 dark:bg-slate-800 px-3 py-2 font-bold uppercase text-[11px] text-slate-600 dark:text-slate-300">
                            Section-Wise Marks
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
                            {selectedResultDetail.sectionResults.map((sec) => (
                              <div key={sec.sectionId} className="p-3">
                                <p className="font-bold text-slate-800 dark:text-white">{sec.sectionName}</p>
                                <p className="text-slate-500 mt-0.5">
                                  Score: <strong className="text-emerald-600">{sec.score}</strong> · {sec.correct}✓ / {sec.wrong}✗ / {sec.unattempted} unans
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="space-y-3">
                        {questionsList.map((q, idx) => {
                          const choice = selMap[idx] !== undefined ? selMap[idx] : selMap[String(idx)];
                          const opts = Array.isArray(q.options) && q.options.length ? q.options : [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean);
                          const correctIdx = q.correctAnswer !== undefined ? q.correctAnswer : q.correct;
                          const isUnanswered = choice === undefined || choice === "";
                          const isRight = !isUnanswered && (typeof choice === "number" ? choice === correctIdx : String(choice).toLowerCase() === String(q.blankAnswer || "").toLowerCase());
                          return (
                            <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#072167] dark:text-blue-400">Q{idx + 1}. ({q.sectionName || q.section || "General"})</span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  isUnanswered ? "bg-slate-200 text-slate-600" : isRight ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                                }`}>
                                  {isUnanswered ? "Unattempted" : isRight ? "Correct" : "Incorrect"}
                                </span>
                              </div>
                              <p className="text-sm font-semibold text-slate-900 dark:text-white">{q.question || q.text}</p>
                              {q.imageUrl && (
                                <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-sm">
                                  <img src={q.imageUrl} alt={`Question ${idx + 1} diagram`} className="max-h-44 w-auto rounded object-contain" />
                                </div>
                              )}
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {opts.map((o, oIdx) => (
                                  <div
                                    key={oIdx}
                                    className={`px-3 py-1.5 rounded-lg border ${
                                      oIdx === correctIdx
                                        ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 font-bold text-emerald-800 dark:text-emerald-300"
                                        : oIdx === choice
                                        ? "border-red-500 bg-red-50 dark:bg-red-950/30 font-bold text-red-800 dark:text-red-300"
                                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
                                    }`}
                                  >
                                    {o} {oIdx === correctIdx ? "✓" : oIdx === choice ? "(Student Choice)" : ""}
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })()}

      {banTarget && (<div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setBanTarget(null)}>
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-sm p-5" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Suspend {banTarget.name}?</h3>
              <button onClick={() => setBanTarget(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"><X size={16}/></button>
            </div>
            <p className="text-xs text-slate-500 mb-3">They'll be logged out immediately and blocked from signing back in.</p>
            <textarea autoFocus value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="Reason (e.g. exam malpractice, policy violation)..." rows={3} className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2 text-xs outline-none focus:border-red-500 transition resize-none"/>
            <div className="flex gap-2 mt-4">
              <button onClick={() => setBanTarget(null)} className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300">Cancel</button>
              <button onClick={confirmBan} className="flex-1 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold transition">Suspend Account</button>
            </div>
          </div>
        </div>)}
    </div>);
}
