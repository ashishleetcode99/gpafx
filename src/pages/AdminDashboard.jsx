"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { getAllUsers, setBanStatus, getViolationCount, getMarqueeItems, setMarqueeItems, defaultMarqueeItems, getExamCategories, setExamCategories, defaultExamCategories, getFeaturedCourses, setFeaturedCourses, defaultFeaturedCourses, } from "@/utils/content-store";
import CourseCard from "@/components/CourseCard";
import { mockTestsData, GPA_YOUTUBE_CHANNEL } from "@/data/mock-data";
import { Users, GraduationCap, BookOpen, Award, Video, Search, ShieldOff, ShieldCheck, ExternalLink, Plus, Upload, BarChart3, X, Palette, Flame, Trash2, RotateCcw, Check, LayoutGrid, Radio, Megaphone, Send, Bell, RefreshCw, CheckCircle2 } from "lucide-react";
import { fetchNotifications, broadcastNotification, deleteNotification, fetchAllUsersAdmin, banUserAdmin } from "@/api/apiClient";
const TABS = ["Overview", "Students", "Teachers", "Broadcasts", "Design"];
const DESIGN_SECTIONS = ["Ticker", "Exam Categories", "Courses"];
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
    const tab = queryTab === "teachers" ? "Teachers" : queryTab === "students" ? "Students" : (queryTab === "broadcasts" || queryTab === "notifications") ? "Broadcasts" : queryTab === "design" ? "Design" : "Overview";
    const setTab = (t) => {
        router.push(t === "Overview" ? "/dashboard/admin" : `/dashboard/admin?tab=${t.toLowerCase()}`);
    };
    const [users, setUsers] = useState([]);
    const [query, setQuery] = useState("");
    const [banTarget, setBanTarget] = useState(null);
    const [banReason, setBanReason] = useState("");
    // Design tab — homepage content blocks, editable without touching source.
    const [designSection, setDesignSection] = useState("Ticker");
    const [marquee, setMarquee] = useState([]);
    const [marqueeDirty, setMarqueeDirty] = useState(false);
    const [marqueeSaved, setMarqueeSaved] = useState(false);
    const [categories, setCategories] = useState([]);
    const [categoriesDirty, setCategoriesDirty] = useState(false);
    const [categoriesSaved, setCategoriesSaved] = useState(false);
    const [courses, setCourses] = useState([]);
    const [coursesDirty, setCoursesDirty] = useState(false);
    const [coursesSaved, setCoursesSaved] = useState(false);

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
    const [broadcastSuccess, setBroadcastSuccess] = useState(false);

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
        </div>)}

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
