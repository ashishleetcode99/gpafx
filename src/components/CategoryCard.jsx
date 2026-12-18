import Link from "next/link";
import TiltCard from "./TiltCard";
import { Landmark, Briefcase, Shield, Compass, ArrowRight, Check } from "lucide-react";

function getCategoryImage(label = "") {
  const t = String(label).toLowerCase();
  if (t.includes("csat") || t.includes("upsc")) return "/images/course-csat.png";
  if (t.includes("place") || t.includes("campus")) return "/images/course-placement.png";
  if (t.includes("defen") || t.includes("nda") || t.includes("cds")) return "/images/course-defence.png";
  if (t.includes("bank") || t.includes("sbi") || t.includes("ibps")) return "/images/course-banking.png";
  return "/images/hero-campus.png";
}

export default function CategoryCard({ label, description, path }) {
  const norm = label.toLowerCase();

  // Color config matching the reference design exactly
  const config = norm.includes("csat") || norm.includes("upsc")
    ? {
        themeKey: "csat",
        accent: "text-purple-600 dark:text-purple-400",
        badgeBg: "bg-purple-100/80 dark:bg-purple-950/60",
        badgeText: "text-purple-700 dark:text-purple-300",
        badgeBorder: "border-purple-200 dark:border-purple-800/60",
        iconBg: "bg-gradient-to-br from-purple-100 to-purple-50 dark:from-purple-950/50 dark:to-purple-900/30",
        iconBorder: "border-purple-200/90 dark:border-purple-800/60",
        iconColor: "text-purple-600 dark:text-purple-400",
        icon: Compass,
        cardBg: "bg-gradient-to-b from-[#faf5ff] via-white to-[#f5edff] dark:from-[#160d22] dark:via-[#100918] dark:to-[#170e24]",
        cardBorder: "border-purple-200/70 hover:border-purple-400 dark:border-purple-900/50 dark:hover:border-purple-600",
        cardShadow: "shadow-lg shadow-purple-900/5 hover:shadow-2xl hover:shadow-purple-600/15",
        haloBg: "bg-purple-500/15 dark:bg-purple-500/20",
        btnGradient: "bg-gradient-to-r from-[#7c3aed] to-[#6d28d9] hover:from-[#6d28d9] hover:to-[#5b21b6] shadow-md shadow-purple-600/25",
        imgSrc: "/cat-upsc-3d.png",
        imgAlt: "3D UPSC CSAT Prep",
        titlePrefix: "UPSC",
        titleSuffix: "CSAT",
        shortDesc: "High-impact CSAT preparation covering Comprehension, Reasoning & Quant.",
      }
    : norm.includes("place") || norm.includes("campus") || norm.includes("ssc")
    ? {
        themeKey: "placement",
        accent: "text-blue-600 dark:text-blue-400",
        badgeBg: "bg-blue-100/80 dark:bg-blue-950/60",
        badgeText: "text-blue-700 dark:text-blue-300",
        badgeBorder: "border-blue-200 dark:border-blue-800/60",
        iconBg: "bg-gradient-to-br from-blue-100 to-blue-50 dark:from-blue-950/50 dark:to-blue-900/30",
        iconBorder: "border-blue-200/90 dark:border-blue-800/60",
        iconColor: "text-blue-600 dark:text-blue-400",
        icon: Briefcase,
        cardBg: "bg-gradient-to-b from-[#f5f9ff] via-white to-[#edf5ff] dark:from-[#0a1222] dark:via-[#070d18] dark:to-[#0b1424]",
        cardBorder: "border-blue-200/70 hover:border-blue-400 dark:border-blue-900/50 dark:hover:border-blue-600",
        cardShadow: "shadow-lg shadow-blue-900/5 hover:shadow-2xl hover:shadow-blue-600/15",
        haloBg: "bg-blue-500/15 dark:bg-blue-500/20",
        btnGradient: "bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] hover:from-[#1d4ed8] hover:to-[#1e40af] shadow-md shadow-blue-600/25",
        imgSrc: "/cat-ssc-3d.png",
        imgAlt: "3D Placement Preparation",
        titlePrefix: "Placement",
        titleSuffix: "Preparation",
        shortDesc: "Campus recruitment training: Aptitude, Logical Reasoning, Coding & Verbal.",
      }
    : norm.includes("defen") || norm.includes("nda") || norm.includes("cds") || norm.includes("railway")
    ? {
        themeKey: "defence",
        accent: "text-emerald-600 dark:text-emerald-400",
        badgeBg: "bg-emerald-100/80 dark:bg-emerald-950/60",
        badgeText: "text-emerald-700 dark:text-emerald-300",
        badgeBorder: "border-emerald-200 dark:border-emerald-800/60",
        iconBg: "bg-gradient-to-br from-emerald-100 to-emerald-50 dark:from-emerald-950/50 dark:to-emerald-900/30",
        iconBorder: "border-emerald-200/90 dark:border-emerald-800/60",
        iconColor: "text-emerald-600 dark:text-emerald-400",
        icon: Shield,
        cardBg: "bg-gradient-to-b from-[#f0fdf4] via-white to-[#e8fbf0] dark:from-[#091e13] dark:via-[#06170e] dark:to-[#0a2014]",
        cardBorder: "border-emerald-200/70 hover:border-emerald-400 dark:border-emerald-900/50 dark:hover:border-emerald-600",
        cardShadow: "shadow-lg shadow-emerald-900/5 hover:shadow-2xl hover:shadow-emerald-600/15",
        haloBg: "bg-emerald-500/15 dark:bg-emerald-500/20",
        btnGradient: "bg-gradient-to-r from-[#059669] to-[#047857] hover:from-[#047857] hover:to-[#065f46] shadow-md shadow-emerald-600/25",
        imgSrc: "/cat-railway-3d.png",
        imgAlt: "3D Defence Exams Prep",
        titlePrefix: "Defence",
        titleSuffix: "Exams",
        shortDesc: "Rigorous coaching for NDA, CDS, AFCAT & CAPF with CBT aptitude & SSB guidance.",
      }
    : {
        themeKey: "banking",
        accent: "text-rose-600 dark:text-rose-400",
        badgeBg: "bg-rose-100/80 dark:bg-rose-950/60",
        badgeText: "text-rose-700 dark:text-rose-300",
        badgeBorder: "border-rose-200 dark:border-rose-800/60",
        iconBg: "bg-gradient-to-br from-rose-100 to-rose-50 dark:from-rose-950/50 dark:to-rose-900/30",
        iconBorder: "border-rose-200/90 dark:border-rose-800/60",
        iconColor: "text-rose-600 dark:text-rose-400",
        icon: Landmark,
        cardBg: "bg-gradient-to-b from-[#fff7f8] via-white to-[#fef0f2] dark:from-[#180d12] dark:via-[#12090e] dark:to-[#1a0a13]",
        cardBorder: "border-rose-200/70 hover:border-rose-400 dark:border-rose-900/50 dark:hover:border-rose-600",
        cardShadow: "shadow-lg shadow-rose-900/5 hover:shadow-2xl hover:shadow-rose-600/15",
        haloBg: "bg-rose-500/15 dark:bg-rose-500/20",
        btnGradient: "bg-gradient-to-r from-[#e11d48] to-[#be123c] hover:from-[#be123c] hover:to-[#9f1239] shadow-md shadow-rose-600/25",
        imgSrc: "/cat-banking-3d.png",
        imgAlt: "3D Banking Academy",
        titlePrefix: "Banking",
        titleSuffix: "Exams",
        shortDesc: "Comprehensive syllabus for SBI PO, IBPS PO, Clerk, RBI & RRB.",
      };

  const IconComponent = config.icon;

  return (
    <TiltCard className="h-full rounded-[28px] transition-all duration-300">
      <Link
        href={path}
        className={`group relative flex h-full flex-col justify-between rounded-[28px] ${config.cardBg} border ${config.cardBorder} p-6 sm:p-7 ${config.cardShadow} transition-all duration-300 overflow-hidden`}
      >
        {/* Soft Ambient Halo */}
        <div
          className={`absolute -top-12 -right-12 w-36 h-36 ${config.haloBg} rounded-full blur-2xl group-hover:scale-150 transition-transform duration-500 pointer-events-none`}
        />

        {/* Top Row: Squircle Icon & Track Label */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-5">
            {/* Squircle Icon */}
            <div
              className={`w-12 h-12 rounded-2xl ${config.iconBg} border ${config.iconBorder} flex items-center justify-center shadow-xs group-hover:scale-110 transition-transform duration-300`}
            >
              <IconComponent size={22} className={config.iconColor} />
            </div>

            <span
              className={`inline-flex items-center px-3 py-1 rounded-full ${config.badgeBg} border ${config.badgeBorder} ${config.badgeText} text-[10px] font-extrabold uppercase tracking-wider shadow-2xs`}
            >
              Exam Track
            </span>
          </div>

          {/* Category Visual Banner */}
          <div className="mb-4 rounded-2xl overflow-hidden border border-black/5 dark:border-white/10 aspect-[16/9] bg-slate-100 dark:bg-slate-800 shadow-xs">
            <img
              src={getCategoryImage(label)}
              alt={label}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          </div>

          {/* Subtitle / Kicker */}
          <p
            className={`text-[11px] uppercase tracking-[0.24em] ${config.accent} font-extrabold mb-1`}
          >
            SPECIALIZED PREP
          </p>

          {/* Main Title */}
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
            <span className={config.accent}>{config.titlePrefix} </span>
            <span className="text-slate-800 dark:text-slate-100">{config.titleSuffix}</span>
          </h3>

          {/* Middle Content: Description text */}
          <div className="mt-2 mb-4 min-h-[84px]">
            <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600 dark:text-slate-300 font-medium">
              {description || config.shortDesc}
            </p>
          </div>
        </div>

        {/* Bottom CTA: Solid Gradient Pill Button matching Image 1 */}
        <div className="mt-4 pt-2 z-10 relative">
          <div
            className={`w-full py-2.5 px-4 rounded-full ${config.btnGradient} text-white flex items-center justify-between font-bold text-xs shadow-md transition-all duration-300 group-hover:shadow-lg`}
          >
            <span className="tracking-wide">Explore syllabus & tests</span>
            <div className="w-6 h-6 rounded-full bg-white/20 group-hover:bg-white text-white group-hover:text-slate-900 flex items-center justify-center transition-all duration-300 group-hover:translate-x-0.5">
              <ArrowRight size={13} strokeWidth={2.5} />
            </div>
          </div>
        </div>
      </Link>
    </TiltCard>
  );
}
