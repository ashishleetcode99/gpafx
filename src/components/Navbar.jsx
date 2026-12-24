"use client";

import BrandName from "@/components/BrandName";
import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "@/context/ThemeContext";
import { useAuth } from "@/context/AuthContext";
import {
  Search,
  ChevronDown,
  Sun,
  Moon,
  Menu,
  X,
  BookOpen,
  Award,
  FileText,
  Home,
  LogOut,
  LayoutDashboard,
  ExternalLink,
  Video,
  Info,
  Globe,
  Briefcase,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { GPA_YOUTUBE_CHANNEL, freeNotes } from "@/data/mock-data";
import { getInitials } from "@/utils/initials";
import { fetchCourses, fetchMockTests } from "@/api/apiClient";
import NotificationBell from "./NotificationBell";

export default function Navbar() {
  const pathname = usePathname();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCourses, setSearchCourses] = useState([]);
  const [searchTests, setSearchTests] = useState([]);
  const userMenuRef = useRef(null);
  const searchInputRef = useRef(null);
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();

  // Close menus on route change
  useEffect(() => {
    setIsMobileMenuOpen(false);
    setIsUserMenuOpen(false);
    setIsSearchOpen(false);
  }, [pathname]);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

  // Focus search input when open
  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      setTimeout(() => searchInputRef.current?.focus(), 100);
      fetchCourses().then(setSearchCourses).catch((err) => console.error("Courses could not be loaded for search:", err));
      fetchMockTests().then(setSearchTests);
    }
  }, [isSearchOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setIsUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Determine Dashboard URL based on User Role
  const dashboardHref = user
    ? user.role === "admin"
      ? "/dashboard/admin"
      : user.role === "teacher"
        ? "/dashboard/teacher"
        : "/dashboard/student"
    : "/dashboard/student";

  // Navigation matching Image 1
  const navigation = [
    { href: "/", label: "Home", icon: <Home size={18} /> },
    { href: "/courses", label: "Courses", icon: <BookOpen size={18} /> },
    { href: "/mock-tests", label: "Mock Tests", icon: <Award size={18} /> },
    { href: "/study-materials", label: "Study Materials", icon: <FileText size={18} /> },
    { href: "/careers", label: "Careers", icon: <Briefcase size={18} /> },
    { href: "/about", label: "About", icon: <Info size={18} /> },
  ];

  const isLinkActive = (href) => {
    if (!pathname) return false;
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  // Quick Search filtering
  const filteredCourses = searchCourses.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 3);

  const filteredTests = searchTests.filter((t) =>
    (t.title || "").toLowerCase().includes(searchQuery.toLowerCase())
  ).slice(0, 3);

  return (
    <>
      <header className="fixed top-0 z-40 w-full bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-b border-slate-100 dark:border-slate-800 transition-colors duration-200 shadow-2xs">
        {/* Slim Dark Navy Top Info Strip (Reference Design) */}
        <div className="hidden md:block bg-[#07162c] text-slate-200 border-b border-white/10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between text-[11px] font-medium">
            <div className="flex items-center gap-3">
              <BrandName className="font-bold" />
              <span className="text-slate-500 dark:text-slate-400">|</span>
              <span className="text-slate-300">Learn • Practice • Excel</span>
            </div>
            <div className="flex items-center gap-4 text-slate-300">
              <Link href="/contact" className="hover:text-white transition">Academic Support</Link>
              <span className="text-slate-600">|</span>
              <a href="https://www.youtube.com/@gpa-gyanpraptiacademy" target="_blank" rel="noopener noreferrer" className="hover:text-white transition">YouTube</a>
              <a href="https://whatsapp.com/channel/0029VaLIFjJFcow2efGfPQ27" target="_blank" rel="noopener noreferrer" className="hover:text-emerald-300 transition">WhatsApp</a>
            </div>
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16 sm:h-18">
          
          {/* Brand Logo matching Official Emblem */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
            <img
              src="/gpa-logo-clean.png"
              alt="Gyan Prapti Academy"
              className="h-10 sm:h-12 w-10 sm:w-12 rounded-full object-contain shadow-xs border border-slate-200/60 dark:border-slate-800 transition-transform group-hover:scale-105"
            />
            <div className="hidden sm:block">
              <span className="block text-base font-black tracking-tight leading-tight">
                <BrandName />
              </span>
              <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Growing Your Dreams With Us...
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden xl:flex items-center gap-2 xl:gap-3">
            {navigation.map((item) => {
              const active = isLinkActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative px-3.5 py-1.5 rounded-full text-sm transition-all duration-150 ${
                    active
                      ? "font-bold bg-[#072167] text-white shadow-xs"
                      : "font-semibold text-slate-700 dark:text-slate-200 hover:text-[#991b1b] dark:hover:text-red-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1 sm:gap-3.5 shrink-0">
            {/* Real-time Notification System (only for logged-in users) */}
            {user && <NotificationBell />}

            {/* Search Icon Button matching Image 1 */}
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              className="p-2 sm:p-2.5 rounded-full text-slate-700 dark:text-slate-300 hover:text-[#b91c1c] dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Search tests, study materials & courses"
              aria-label="Search"
            >
              <Search size={19} />
            </button>

            {/* Subtle Theme Toggle */}
            <div className="hidden sm:flex items-center p-1 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                title={theme === "dark" ? "Switch to Daytime" : "Switch to Night"}
                className="p-1.5 rounded-full text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition"
              >
                {theme === "dark" ? (
                  <Moon size={14} className="text-blue-400 fill-blue-400" />
                ) : (
                  <Sun size={14} className="text-amber-500 fill-amber-500" />
                )}
              </button>
            </div>

            {/* Auth Buttons matching Image 1 */}
            {user ? (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-1.5 sm:gap-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 pl-1 pr-2 sm:pl-1.5 sm:pr-3 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition shadow-xs"
                >
                  <div className="w-7 h-7 rounded-full bg-gradient-to-br from-red-600 to-[#00154D] flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-xs">
                    {getInitials(user.name)}
                  </div>
                  <span className="hidden min-[400px]:inline max-w-[100px] sm:max-w-[120px] truncate">{user.name}</span>
                  <ChevronDown
                    size={13}
                    className={`transition-transform duration-200 ${
                      isUserMenuOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {isUserMenuOpen && (
                  <div className="fixed inset-x-4 top-20 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-3 sm:w-56 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-2xl z-50">
                    <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {user.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium truncate">
                        {user.email}
                      </p>
                      <span className="inline-block mt-1 text-[11px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400">
                        {user.role}
                      </span>
                    </div>

                    <Link
                      href={dashboardHref}
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      <LayoutDashboard size={15} className="text-red-500" />
                      <span>My Dashboard</span>
                    </Link>

                    <Link
                      href="/mock-tests"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                    >
                      <Award size={15} className="text-amber-500" />
                      <span>My Mock Tests</span>
                    </Link>

                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        logout();
                      }}
                      className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-bold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition mt-1 border-t border-slate-100 dark:border-slate-800 pt-2"
                    >
                      <LogOut size={15} />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2.5">
                {/* Login Button */}
                <Link
                  href="/login"
                  className={`px-5 py-2 rounded-full font-bold text-xs sm:text-sm transition-all active:scale-95 ${
                    pathname === "/login"
                      ? "bg-[#991b1b] hover:bg-[#b91c1c] text-white shadow-sm hover:shadow-md"
                      : "border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  Login
                </Link>

                {/* Sign Up Button */}
                <Link
                  href="/register"
                  className={`px-5 py-2 rounded-full font-bold text-xs sm:text-sm transition-all active:scale-95 ${
                    pathname === "/register"
                      ? "bg-[#991b1b] hover:bg-[#b91c1c] text-white shadow-sm hover:shadow-md"
                      : "border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  Sign Up
                </Link>
              </div>
            )}

            {/* Mobile & Tablet Hamburger Button */}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-expanded={isMobileMenuOpen}
              className="xl:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              aria-label="Toggle navigation menu"
            >
              {isMobileMenuOpen ? <X size={22} className="text-red-600" /> : <Menu size={22} />}
            </button>
          </div>
        </div>
      </header>

      {/* Quick Search Modal */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-20 px-4 animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center gap-3">
              <Search className="text-slate-500 dark:text-slate-400" size={20} />
              <input aria-label="Search courses, mock tests, topics"
                ref={searchInputRef}
                type="text"
                placeholder="Search courses, mock tests, topics..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full text-sm font-semibold bg-transparent focus:outline-none text-slate-900 dark:text-white placeholder:text-slate-500 dark:placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setIsSearchOpen(false)}
                className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 max-h-96 overflow-y-auto space-y-4">
              {searchQuery ? (
                <>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Courses
                    </p>
                    {filteredCourses.length > 0 ? (
                      <div className="space-y-1">
                        {filteredCourses.map((c) => (
                          <Link
                            key={c.id}
                            href={`/courses/${c.slug}`}
                            onClick={() => setIsSearchOpen(false)}
                            className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                          >
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {c.title}
                            </span>
                            <span className="text-[11px] text-red-600 font-extrabold">
                              {c.category}
                            </span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No matching courses</p>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Mock Tests
                    </p>
                    {filteredTests.length > 0 ? (
                      <div className="space-y-1">
                        {filteredTests.map((t) => (
                          <Link
                            key={t.id}
                            href={`/mock-tests/${t.id}/take`}
                            onClick={() => setIsSearchOpen(false)}
                            className="flex items-center justify-between p-2.5 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 transition"
                          >
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                              {t.title}
                            </span>
                            <span className="text-[11px] text-emerald-600 font-extrabold">
                              {t.duration} Mins CBT
                            </span>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No matching mock tests</p>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-6 text-center space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Type keywords to search across CSAT, Placement Prep, Defence, Banking, Notes and Test Series.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                    {["UPSC CSAT", "Campus Placement", "Defence NDA", "SBI PO Banking", "Quantitative"].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSearchQuery(k)}
                        className="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-red-50 hover:text-red-600 transition"
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen Mobile Drawer Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md xl:hidden animate-fadeIn"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Drawer Panel */}
      <div
        inert={!isMobileMenuOpen}
        className={`fixed top-0 right-0 z-50 h-full w-full sm:w-[360px] max-w-full bg-white dark:bg-slate-950 shadow-2xl transition-transform duration-300 ease-out xl:hidden flex flex-col justify-between p-6 overflow-y-auto ${
          isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <Link href="/" onClick={() => setIsMobileMenuOpen(false)} className="flex items-center gap-2.5">
              <img src="/gpa-logo-clean.png" alt="Gyan Prapti Academy" className="h-10 w-10 rounded-full object-contain border border-slate-200 dark:border-slate-800" />
              <div>
                <span className="block text-sm font-black leading-tight">
                  <BrandName />
                </span>
                <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  Growing Your Dreams With Us...
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-red-600 transition"
              aria-label="Close navigation"
            >
              <X size={20} />
            </button>
          </div>

          {!user && (
            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center justify-center py-2.5 rounded-full text-xs font-bold transition ${
                  pathname === "/login"
                    ? "bg-[#991b1b] text-white"
                    : "border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50"
                }`}
              >
                Login
              </Link>
              <Link
                href="/register"
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center justify-center py-2.5 rounded-full text-xs font-bold transition ${
                  pathname === "/register"
                    ? "bg-[#991b1b] text-white"
                    : "border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50"
                }`}
              >
                Sign Up
              </Link>
            </div>
          )}

          <div className="space-y-1">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 px-3 mb-2">
              Menu
            </p>
            {navigation.map((item) => {
              const active = isLinkActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
                    active
                      ? "bg-red-50 dark:bg-red-500/10 text-[#b91c1c] dark:text-red-400"
                      : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900"
                  }`}
                >
                  <span>{item.icon}</span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="space-y-4 pt-5 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Theme:</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTheme("light")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                  theme === "light"
                    ? "bg-amber-500 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Sun size={14} /> <span>Day</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme("dark")}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                  theme === "dark"
                    ? "bg-blue-600 text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                }`}
              >
                <Moon size={14} /> <span>Night</span>
              </button>
            </div>
          </div>

          {user && (
            <button
              type="button"
              onClick={() => {
                setIsMobileMenuOpen(false);
                logout();
              }}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-xs font-extrabold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 hover:bg-red-100 transition"
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
