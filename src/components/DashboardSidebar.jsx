"use client";
import BrandName from "@/components/BrandName";
import { getInitials } from "@/utils/initials";
import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import NotificationBell from "@/components/NotificationBell";
import { BarChart3, BookOpen, FileText, Video, PlusCircle, Users, ShieldCheck, LogOut, Award, Sun, Moon, Menu, X, Home, Upload, UserCircle, Palette, CreditCard, Mail, Megaphone, Ticket, ClipboardCheck, Quote } from "lucide-react";
// Tailwind's lg. Only the bell on screen is mounted, so notifications are loaded once.
const desktopQuery = window.matchMedia("(min-width: 64rem)");
const watchDesktop = (onChange) => {
    desktopQuery.addEventListener("change", onChange);
    return () => desktopQuery.removeEventListener("change", onChange);
};

export default function DashboardSidebar() {
    const isDesktop = useSyncExternalStore(watchDesktop, () => desktopQuery.matches);
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user, logout } = useAuth();
    const { theme, toggleTheme, setTheme } = useTheme();
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const isTeacher = pathname?.includes("/teacher") || user?.role === "teacher";
    const isAdmin = pathname?.includes("/admin") || user?.role === "admin";
    const currentSearch = searchParams?.toString() ? `?${searchParams.toString()}` : "";
    const currentUrl = `${pathname}${currentSearch}`;

    let links = [];
    const isLinkActive = (linkHref) => {
        if (linkHref.includes("?")) {
            return currentUrl === linkHref;
        }
        // Sections without their own sidebar link (e.g. a student's "My Tests") belong to the main dashboard link
        return pathname === linkHref && !links.some((l) => l.href.includes("?") && l.href === currentUrl);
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
        { href: "/dashboard/teacher?tab=courses", label: "My Courses", icon: <BookOpen size={18}/> },
        { href: "/dashboard/teacher?tab=videos", label: "Assign YouTube Videos", icon: <Video size={18}/> },
        { href: "/dashboard/teacher?tab=builder", label: "Create Test", icon: <PlusCircle size={18}/> },
        { href: "/dashboard/teacher?tab=question-bank", label: "Question Bank", icon: <BookOpen size={18}/> },
        { href: "/dashboard/teacher?tab=students", label: "Student Scores & Logs", icon: <Users size={18}/> },
    ];
    const adminLinks = [
        { href: "/dashboard/admin", label: "Master Overview", icon: <ShieldCheck size={18}/> },
        { href: "/dashboard/admin?tab=payments", label: "Payments & CRM", icon: <CreditCard size={18}/> },
        { href: "/dashboard/admin?tab=course-approvals", label: "Course Approvals", icon: <ClipboardCheck size={18}/> },
        { href: "/dashboard/admin?tab=coupons", label: "Coupons", icon: <Ticket size={18}/> },
        { href: "/dashboard/admin?tab=results", label: "Exam Results", icon: <Award size={18}/> },
        { href: "/dashboard/admin?tab=broadcasts", label: "Broadcasts", icon: <Megaphone size={18}/> },
        { href: "/dashboard/admin?tab=messages", label: "Messages & Applications", icon: <Mail size={18}/> },
        { href: "/dashboard/admin?tab=testimonials", label: "Testimonials", icon: <Quote size={18}/> },
        { href: "/dashboard/admin?tab=students", label: "Manage Students", icon: <Users size={18}/> },
        { href: "/dashboard/admin?tab=teachers", label: "Manage Teachers", icon: <Users size={18}/> },
        { href: "/dashboard/admin?tab=design", label: "Design", icon: <Palette size={18}/> },
        { href: "/dashboard/admin/manage-courses", label: "Manage Courses", icon: <BookOpen size={18}/> },
        { href: "/dashboard/admin/create-course", label: "Create Course", icon: <PlusCircle size={18}/> },
        { href: "/study-materials", label: "Study Materials", icon: <Upload size={18}/> },
    ];
    links = isAdmin ? adminLinks : isTeacher ? teacherLinks : studentLinks;
    const roleName = isAdmin ? "Administrator" : isTeacher ? "Faculty Member" : "Student Aspirant";
    const userInitials = getInitials(user?.name);
    const hasCustomPhoto = Boolean(user?.profileImage && !String(user.profileImage).includes("dicebear.com"));
    useEffect(() => {
        if (!isMobileOpen) return;
        const onKey = (e) => { if (e.key === "Escape") setIsMobileOpen(false); };
        const prev = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        window.addEventListener("keydown", onKey);
        return () => {
            document.body.style.overflow = prev;
            window.removeEventListener("keydown", onKey);
        };
    }, [isMobileOpen]);
    return (<>
      {/* MOBILE TOP BAR FOR DASHBOARD (Phones & Tablets) */}
      <div className="lg:hidden sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2 shadow-sm">
        <Link href="/" className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-full overflow-hidden bg-white p-0.5 border border-slate-200 dark:border-slate-700 shrink-0">
            <img src="/gpa-logo-clean.png" alt="GPA Logo" className="w-full h-full object-contain rounded-full"/>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-black leading-none shrink-0">
              <BrandName short />
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-400 truncate max-w-[115px] sm:max-w-none">
              {roleName}
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2 shrink-0">
          {!isDesktop && <NotificationBell />}
          <button type="button" onClick={toggleTheme} className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200" title="Toggle Light / Dark" aria-label="Switch between light and dark mode">
            {theme === "light" ? <Sun size={17} className="text-amber-500"/> : <Moon size={17} className="text-blue-400"/>}
          </button>

          <button type="button" onClick={() => setIsMobileOpen(!isMobileOpen)} className="p-2.5 rounded-xl bg-[#072167] dark:bg-red-600 text-white" aria-label={isMobileOpen ? "Close menu" : "Open menu"} aria-expanded={isMobileOpen}>
            {isMobileOpen ? <X size={18}/> : <Menu size={18}/>}
          </button>
        </div>
      </div>

      {/* MOBILE SLIDE-OUT DRAWER */}
      {isMobileOpen && (<div onClick={(e) => { if (e.target === e.currentTarget) setIsMobileOpen(false); }} className="lg:hidden fixed inset-0 z-50 bg-black/60 flex flex-col justify-end sm:items-center">
          <div role="dialog" aria-modal="true" aria-label="Dashboard menu" className="w-full sm:max-w-lg bg-white dark:bg-slate-900 rounded-t-[28px] border-t border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 max-h-[85dvh] overscroll-contain overflow-y-auto">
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
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{user?.email || "member@gpa.in"}</div>
                </div>
              </div>
              <button type="button" autoFocus aria-label="Close menu" onClick={() => setIsMobileOpen(false)} className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 shrink-0">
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
                return (<Link key={link.label} href={link.href} aria-current={isActive ? "page" : undefined} onClick={() => setIsMobileOpen(false)} className={`flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition ${isActive
                        ? "bg-red-600 text-white shadow-md shadow-slate-900/15"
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
      <aside className="w-64 flex-shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 hidden lg:flex flex-col h-dvh shadow-sm sticky top-0 z-30 transition-colors duration-200">
        <div className="p-5 min-h-0 flex-1 overflow-y-auto">
          <div className="flex items-center justify-between gap-1 mb-5">
          <Link href="/" className="inline-flex items-center gap-2.5 group min-w-0">
            <div className="w-10 h-10 rounded-full overflow-hidden bg-white shadow-sm border border-slate-200/80 dark:border-slate-800 p-0.5 flex items-center justify-center">
              <img src="/gpa-logo-clean.png" alt="GPA Logo" className="w-full h-full object-contain rounded-full"/>
            </div>
            <div>
              <div className="text-base font-black leading-none">
                <BrandName short />
              </div>
              <div className="text-[11px] font-bold mt-0.5">
                <BrandName />
              </div>
            </div>
          </Link>
          {isDesktop && <NotificationBell inSidebar />}
          </div>

          {/* Role Badge */}
          <div className="mb-5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
            <span>{roleName}</span>
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
          </div>

          <nav aria-label="Dashboard" className="flex flex-col gap-1">
            {links.map((link) => {
            const isActive = isLinkActive(link.href);
            return (<Link key={link.label} href={link.href} aria-current={isActive ? "page" : undefined} className={`flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all font-bold text-xs ${isActive
                    ? "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/20 shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"}`}>
                  {link.icon}
                  {link.label}
                </Link>);
        })}
          </nav>
        </div>

        {/* User Profile & Theme Controls */}
        <div className="shrink-0 p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <button type="button" onClick={toggleTheme} className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
            <span className="flex items-center gap-2">
              {theme === "light" ? <Sun size={15} className="text-amber-500"/> : <Moon size={15} className="text-blue-400"/>}
              {theme === "light" ? "Light Mode" : "Dark Mode"}
            </span>
            <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400 font-extrabold">Switch</span>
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
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">{user?.email || "member@gpa.in"}</p>
              </div>
            </div>
            <button onClick={logout} title="Logout" aria-label="Log out" className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition">
              <LogOut size={16}/>
            </button>
          </div>
        </div>
      </aside>
    </>);
}
