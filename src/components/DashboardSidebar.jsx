"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { BarChart3, BookOpen, FileText, Video, PlusCircle, Users, ShieldCheck, LogOut, Award, Sun, Moon, Menu, X, Home, Upload, UserCircle, Palette, CreditCard, QrCode } from "lucide-react";
export default function DashboardSidebar() {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user, logout } = useAuth();
    const { theme, toggleTheme, setTheme } = useTheme();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const isTeacher = pathname?.includes("/teacher") || user?.role === "teacher";
    const isAdmin = pathname?.includes("/admin") || user?.role === "admin";
    const currentSearch = searchParams?.toString() ? `?${searchParams.toString()}` : "";
    const currentUrl = `${pathname}${currentSearch}`;

    const isLinkActive = (linkHref) => {
        if (linkHref.includes("?")) {
            return currentUrl === linkHref;
        }
        return pathname === linkHref && (!searchParams || !searchParams.get("tab"));
    };

    const studentLinks = [
        { href: "/dashboard/student", label: "My Learning", icon: <BarChart3 size={18}/> },
        { href: "/dashboard/student/profile", label: "My Profile", icon: <UserCircle size={18}/> },
        { href: "/courses", label: "GPA Courses", icon: <BookOpen size={18}/> },
        { href: "/mock-tests", label: "Proctored Tests", icon: <Award size={18}/> },
        { href: "/study-materials", label: "Study Materials", icon: <FileText size={18}/> },
    ];
    const teacherLinks = [
        { href: "/dashboard/teacher", label: "Faculty Hub", icon: <BarChart3 size={18}/> },
        { href: "/dashboard/teacher/profile", label: "My Profile", icon: <UserCircle size={18}/> },
        { href: "/dashboard/teacher?tab=videos", label: "Assign YouTube Videos", icon: <Video size={18}/> },
        { href: "/dashboard/teacher?tab=builder", label: "Create 120m Test", icon: <PlusCircle size={18}/> },
        { href: "/dashboard/teacher?tab=question-bank", label: "Question Bank", icon: <BookOpen size={18}/> },
        { href: "/dashboard/teacher?tab=students", label: "Student Scores & Logs", icon: <Users size={18}/> },
    ];
    const adminLinks = [
        { href: "/dashboard/admin", label: "Master Overview", icon: <ShieldCheck size={18}/> },
        { href: "/dashboard/admin?tab=payments", label: "Payments & CRM", icon: <CreditCard size={18}/> },
        { href: "/dashboard/admin?tab=results", label: "Exam Results", icon: <Award size={18}/> },
        { href: "/dashboard/admin?tab=students", label: "Manage Students", icon: <Users size={18}/> },
        { href: "/dashboard/admin?tab=teachers", label: "Manage Teachers", icon: <Users size={18}/> },
        { href: "/dashboard/admin?tab=design", label: "Design", icon: <Palette size={18}/> },
        { href: "/dashboard/admin/manage-courses", label: "Manage Courses", icon: <BookOpen size={18}/> },
        { href: "/dashboard/admin/create-course", label: "Create Course", icon: <PlusCircle size={18}/> },
        { href: "/study-materials", label: "Study Materials", icon: <Upload size={18}/> },
        { href: "/dashboard/admin", label: "Platform Analytics", icon: <BarChart3 size={18}/> },
    ];
    const links = isAdmin ? adminLinks : isTeacher ? teacherLinks : studentLinks;
    const roleName = isAdmin ? "Administrator" : isTeacher ? "Faculty Member" : "Student Aspirant";
    const userInitials = (() => {
        const cleaned = String(user?.name || "GPA").replace(/^(dr\.|prof\.|mr\.|ms\.|mrs\.)\s+/i, "").trim();
        const parts = cleaned.split(/\s+/).filter(Boolean);
        if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
        return (cleaned.slice(0, 2) || "GP").toUpperCase();
    })();
    const hasCustomPhoto = Boolean(user?.profileImage && !String(user.profileImage).includes("dicebear.com"));
    return (<>
      {/* MOBILE TOP BAR FOR DASHBOARD (Phones & Tablets) */}
      <div className="md:hidden sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-white p-0.5 border border-slate-200 dark:border-slate-700 shrink-0">
            <img src="/gpa-logo-clean.png" alt="GPA Logo" className="w-full h-full object-contain rounded-full"/>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-black leading-none shrink-0">
              <span className="text-[#072167] dark:text-[#1d4ed8]">G</span><span className="text-[#991b1b] dark:text-[#b91c1c]">PA</span>
            </span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 truncate max-w-[115px] sm:max-w-none">
              {roleName}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={toggleTheme} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" title="Toggle Light / Dark">
            {theme === "light" ? <Sun size={17} className="text-amber-500"/> : <Moon size={17} className="text-blue-400"/>}
          </button>

          <button type="button" onClick={() => setIsMobileOpen(!isMobileOpen)} className="p-2 rounded-xl bg-[#072167] dark:bg-red-600 text-white" title="Open Menu">
            {isMobileOpen ? <X size={18}/> : <Menu size={18}/>}
          </button>
        </div>
      </div>

      {/* MOBILE SLIDE-OUT DRAWER */}
      {isMobileOpen && (<div className="md:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex flex-col justify-end">
          <div className="bg-white dark:bg-slate-900 rounded-t-[28px] border-t border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                {hasCustomPhoto ? (
                  <img src={user.profileImage} alt={user?.name || "Profile"} className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow"/>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#072167] to-[#991b1b] text-white font-bold flex items-center justify-center text-sm shadow shrink-0">
                    {userInitials}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-black text-slate-900 dark:text-white truncate">{user?.name || "GPA Member"}</div>
                  <div className="text-xs text-slate-400 truncate">{user?.email || "member@gpa.in"}</div>
                </div>
              </div>
              <button onClick={() => setIsMobileOpen(false)} className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 shrink-0">
                <X size={18}/>
              </button>
            </div>

            <nav className="space-y-1.5 pt-2">
              <Link href="/" onClick={() => setIsMobileOpen(false)} className="flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                <Home size={18}/>
                <span>Return to Website Home</span>
              </Link>

              {links.map((link) => {
                const isActive = isLinkActive(link.href);
                return (<Link key={link.label} href={link.href} onClick={() => setIsMobileOpen(false)} className={`flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition ${isActive
                        ? "bg-red-600 text-white shadow-md shadow-red-600/30"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"}`}>
                    {link.icon}
                    <span>{link.label}</span>
                  </Link>);
            })}
            </nav>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => {
                setIsMobileOpen(false);
                logout();
            }} className="w-full flex items-center justify-center gap-2 p-3 rounded-2xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-bold text-sm">
                <LogOut size={16}/>
                <span>Sign Out from Account</span>
              </button>
            </div>
          </div>
        </div>)}

      {/* DESKTOP STICKY SIDEBAR */}
      <aside className="w-64 flex-shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 hidden md:flex flex-col h-screen shadow-sm sticky top-0 transition-colors duration-200">
        <div className="p-6">
          <Link href="/" className="inline-flex items-center gap-2.5 mb-6 group">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-white shadow-sm border border-slate-200/80 dark:border-slate-800 p-0.5 flex items-center justify-center">
              <img src="/gpa-logo-clean.png" alt="GPA Logo" className="w-full h-full object-contain rounded-full"/>
            </div>
            <div>
              <div className="text-base font-black leading-none">
                <span className="text-[#072167] dark:text-[#1d4ed8]">G</span><span className="text-[#991b1b] dark:text-[#b91c1c]">PA</span>
              </div>
              <div className="text-[10px] font-bold mt-0.5">
                <span className="text-[#072167] dark:text-[#1d4ed8]">Gyan</span> <span className="text-[#991b1b] dark:text-[#b91c1c]">Prapti Academy</span>
              </div>
            </div>
          </Link>

          {/* Role Badge */}
          <div className="mb-6 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>{roleName}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          </div>

          <nav className="flex flex-col gap-1.5">
            {links.map((link) => {
            const isActive = isLinkActive(link.href);
            return (<Link key={link.label} href={link.href} className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all font-bold text-xs ${isActive
                    ? "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"}`}>
                  {link.icon}
                  {link.label}
                </Link>);
        })}
          </nav>
        </div>

        {/* User Profile & Theme Controls */}
        <div className="mt-auto p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <button type="button" onClick={toggleTheme} className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
            <span className="flex items-center gap-2">
              {theme === "light" ? <Sun size={15} className="text-amber-500"/> : <Moon size={15} className="text-blue-400"/>}
              {theme === "light" ? "Light Mode" : "Dark Mode"}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 font-extrabold">Switch</span>
          </button>

          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="flex items-center gap-2.5 overflow-hidden">
              {hasCustomPhoto ? (
                <img src={user.profileImage} alt={user?.name || "Profile"} className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow"/>
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#072167] to-[#991b1b] flex items-center justify-center text-white font-bold text-xs shrink-0 shadow">
                  {userInitials}
                </div>
              )}
              <div className="truncate">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name || "GPA Member"}</p>
                <p className="text-[10px] font-medium text-slate-500 dark:text-slate-400 truncate">{user?.email || "member@gpa.in"}</p>
              </div>
            </div>
            <button onClick={logout} title="Logout" className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition">
              <LogOut size={16}/>
            </button>
          </div>
        </div>
      </aside>
    </>);
}
