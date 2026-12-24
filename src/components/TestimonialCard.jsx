import { BrandText } from "@/components/BrandName";
import { Star, Quote } from "lucide-react";
import { getInitials } from "@/utils/initials";

export default function TestimonialCard({
  name,
  role,
  quote,
}) {
  return (
    <div className="h-full rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-6 sm:p-7 shadow-sm hover:shadow-md hover:border-slate-300 dark:hover:border-slate-700 transition-all duration-300 flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-0.5 text-amber-400">
            {Array.from({ length: 5 }).map((_, i) => (
              <Star key={i} size={14} className="fill-amber-400 text-amber-400" />
            ))}
          </div>
          <Quote size={18} className="text-slate-300 dark:text-slate-700" />
        </div>

        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-normal break-words">
          &ldquo;<BrandText text={quote} />&rdquo;
        </p>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
        <span
          aria-hidden="true"
          className="w-10 h-10 rounded-full bg-[#07162c] dark:bg-[#991b1b] text-white text-xs font-bold flex items-center justify-center shrink-0"
        >
          {getInitials(name)}
        </span>
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#07162c] dark:text-white truncate">{name}</p>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">{role}</p>
        </div>
      </div>
    </div>
  );
}
