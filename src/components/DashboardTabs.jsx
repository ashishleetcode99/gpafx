import { useEffect, useRef } from "react";

const ACTIVE_TONES = {
  red: "bg-red-600 text-white shadow-md shadow-slate-900/15",
  emerald: "bg-emerald-600 text-white shadow-md shadow-slate-900/15",
};

/**
 * Section switcher shared by the student, teacher and admin dashboards.
 * Scrolls sideways on narrow screens and keeps the open section in view.
 */
export default function DashboardTabs({ tabs, active, onChange, tone = "red", label }) {
  const listRef = useRef(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const centre = () => {
      const current = list.querySelector('[aria-current="page"]');
      if (current) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
    };
    // Runs once on observe, then again when the phone is rotated or the window resized
    const observer = new ResizeObserver(centre);
    observer.observe(list);
    return () => observer.disconnect();
  }, [active]);

  return (
    // Phones: stick under the 60px top bar. Desktop: -top-8 cancels main's lg:p-8, so nothing shows above the tabs.
    <nav aria-label={label} className="sticky top-[60px] lg:-top-8 z-20 -mx-1 px-1 bg-slate-50 dark:bg-slate-950 pt-1 lg:pt-3 lg:-mt-2 pb-3 border-b border-slate-200 dark:border-slate-800 mb-6">
      <div ref={listRef} className="relative flex gap-1 overflow-x-auto no-scrollbar p-0.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            aria-current={active === t.id ? "page" : undefined}
            className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
              active === t.id
                ? ACTIVE_TONES[tone]
                : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
