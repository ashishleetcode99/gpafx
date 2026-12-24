import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { 
  Bell, 
  CheckCheck, 
  Video, 
  Award, 
  FileText, 
  ShieldAlert, 
  ExternalLink, 
  X,
  Layers
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { 
  fetchNotifications, 
  markNotificationRead, 
  markAllNotificationsRead 
} from "@/api/apiClient";

// Every category must be in one of these, or it shows only under All
const TABS = [
  { id: "all", label: "All" },
  { id: "classes", label: "Classes", icon: Video, categories: ["classes"] },
  { id: "exams", label: "Exams", icon: Award, categories: ["exams"] },
  { id: "materials", label: "Study Materials", icon: FileText, categories: ["materials"] },
  { id: "notices", label: "Notices", icon: Layers, categories: ["notices", "announcements", "system"] }
];

// The server puts only this account in readBy
const isRead = (n) => Boolean(n.readBy?.length);

export default function NotificationBell({ inSidebar = false }) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const dropdownRef = useRef(null);

  const userId = user?.id || user?.email || "guest";
  const userRole = user?.role || "student";

  // The badge counts everything unread, whichever tab is open
  const unreadCount = notifications.filter((n) => !isRead(n)).length;
  const { categories } = TABS.find((t) => t.id === activeTab);
  const shown = categories ? notifications.filter((n) => categories.includes(n.category)) : notifications;

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const res = await fetchNotifications({ mine: true });
        if (!active) return;
        setNotifications(res.data || []);
        setError("");
      } catch (err) {
        console.error("Failed to load notifications:", err);
        if (active) setError("Notifications could not be loaded. Trying again shortly.");
      }
    };
    loadData();
    const interval = setInterval(loadData, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [userRole, userId]);

  // Click outside listener to auto-close dropdown
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  // Shown as read only once the server has saved it
  const showAsRead = (res, matches) => {
    if (!res?.success) {
      setError("Could not mark as read. Please try again.");
      return;
    }
    setError("");
    setNotifications(prev => prev.map(n => matches(n) ? { ...n, readBy: [userId] } : n));
  };

  const handleMarkAsRead = async (item) => {
    if (isRead(item)) return;
    showAsRead(await markNotificationRead(item.id), (n) => n.id === item.id);
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    showAsRead(await markAllNotificationsRead(), () => true);
    setLoading(false);
  };

  // Icon selector per category
  const getCategoryIcon = (category, priority) => {
    switch (category) {
      case "classes":
        return <Video size={16} className="text-blue-500" />;
      case "exams":
        return <Award size={16} className="text-amber-500" />;
      case "materials":
        return <FileText size={16} className="text-emerald-500" />;
      case "system":
        return <ShieldAlert size={16} className="text-purple-500" />;
      default:
        return <Bell size={16} className="text-red-500" />;
    }
  };

  const getRelativeTime = (isoString) => {
    try {
      const now = new Date();
      const past = new Date(isoString);
      const diffMs = now - past;
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return "Yesterday";
      return `${diffDays}d ago`;
    } catch {
      return "Recent";
    }
  };

  return (
    <div className="relative inline-block" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-full text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus:outline-hidden focus:ring-2 focus:ring-red-500/20"
        title="View Notifications & Announcements"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={isOpen}
      >
        <Bell size={20} className={unreadCount > 0 ? "text-red-600 dark:text-red-400" : ""} />

        {/* Dynamic Unread Badge */}
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex items-center justify-center min-w-[18px] h-[18px] px-1 text-[11px] font-black text-white bg-red-600 rounded-full shadow-xs ring-2 ring-white dark:ring-slate-900 animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown (MNC-Grade Enterprise Architecture) */}
      {isOpen && (
        <div className={`${inSidebar ? "fixed left-4 top-20 w-[400px]" : "fixed inset-x-3 top-20 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2.5 sm:w-[400px] sm:max-w-[420px]"} bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200/90 dark:border-slate-800 z-50 overflow-hidden animate-in fade-in slide-in-from-top-3 duration-200`}>
          
          {/* Header */}
          <div className="px-5 py-4 bg-gradient-to-r from-slate-50 via-white to-slate-50 dark:from-slate-900 dark:via-slate-850 dark:to-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-red-50 dark:bg-red-500/10 flex items-center justify-center text-red-600 dark:text-red-400">
                <Bell size={16} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white leading-tight">
                    Notifications
                  </h3>
                  {unreadCount > 0 && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Classes, mock tests &amp; announcements
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={loading}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                  title="Mark all as read"
                >
                  <CheckCheck size={14} />
                  <span className="hidden sm:inline">Mark all read</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-950/40 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1 rounded-full font-bold text-[11px] transition-all whitespace-nowrap flex items-center gap-1 ${
                    active
                      ? "bg-[#072167] dark:bg-red-600 text-white shadow-2xs"
                      : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-700/60"
                  }`}
                >
                  {tab.icon && <tab.icon size={11} />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <p role="alert" className="px-5 py-2.5 text-[11px] font-bold text-red-700 dark:text-red-400 bg-red-50 dark:bg-red-950/40">
              {error}
            </p>
          )}

          {/* Notification Items List */}
          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60">
            {shown.length === 0 ? (!error && (
              <div className="py-12 px-6 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-500 dark:text-slate-400">
                  <Bell size={20} />
                </div>
                <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  No notifications in this tab
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs mx-auto">
                  New class schedules, uploaded study materials, and published exam papers will appear here in real time.
                </p>
              </div>
            )) : (
              shown.map((item) => {
                const read = isRead(item);
                return (
                  <div
                    key={item.id}
                    onClick={() => handleMarkAsRead(item)}
                    className={`p-4 transition-colors flex gap-3.5 group cursor-pointer ${
                      read
                        ? "bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-850/60"
                        : "bg-red-50/30 dark:bg-red-950/20 hover:bg-red-50/60 dark:hover:bg-red-950/40"
                    }`}
                  >
                    {/* Category Avatar */}
                    <div className="shrink-0 pt-0.5">
                      <div className={`w-9 h-9 rounded-2xl flex items-center justify-center shadow-2xs border ${
                        item.priority === "urgent"
                          ? "bg-red-100 dark:bg-red-900/40 border-red-200 dark:border-red-800"
                          : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                      }`}>
                        {getCategoryIcon(item.category, item.priority)}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {item.category}
                          </span>
                          {item.priority === "urgent" && (
                            <span className="text-[11px] font-black uppercase px-1.5 py-0.5 rounded bg-red-600 text-white animate-pulse">
                              Urgent
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                          {getRelativeTime(item.createdAt)}
                        </span>
                      </div>

                      <h4 className={`text-xs font-bold leading-snug line-clamp-2 ${
                        read ? "text-slate-800 dark:text-slate-200" : "text-slate-950 dark:text-white"
                      }`}>
                        {item.title}
                      </h4>

                      <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.message}
                      </p>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                          {item.senderName}
                        </span>

                        {item.actionUrl && (
                          <Link
                            href={item.actionUrl}
                            onClick={() => setIsOpen(false)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-red-600 dark:text-red-400 hover:underline"
                          >
                            <span>Open</span>
                            <ExternalLink size={11} />
                          </Link>
                        )}
                      </div>
                    </div>

                    {/* Unread Indicator Dot */}
                    {!read && (
                      <div className="shrink-0 flex items-center">
                        <span className="w-2 h-2 rounded-full bg-red-600 shadow-xs" title="Unread" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Info */}
          <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              Role: <strong className="text-slate-600 dark:text-slate-300 capitalize">{userRole}</strong>
            </span>
            <Link
              href={userRole === "admin" ? "/dashboard/admin" : userRole === "teacher" ? "/dashboard/teacher" : "/dashboard/student"}
              onClick={() => setIsOpen(false)}
              className="font-bold text-[#072167] dark:text-[#60a5fa] hover:underline"
            >
              Dashboard Alerts →
            </Link>
          </div>

        </div>
      )}
    </div>
  );
}
