"use client";

import { motion, useInView, useSpring, useTransform } from "framer-motion";
import { useEffect, useRef } from "react";
import { Users, PlayCircle, Trophy, ClipboardCheck } from "lucide-react";

function AnimatedCounter({ value }) {
  const match = value.match(/(\d+)(.*)/);
  const num = match ? parseInt(match[1], 10) : 0;
  const suffix = match ? match[2] : "";
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true, margin: "-40px" });
  const spring = useSpring(0, { stiffness: 55, damping: 20, mass: 1 });

  useEffect(() => {
    if (isInView) spring.set(num);
  }, [isInView, spring, num]);

  const display = useTransform(spring, (current) => Math.floor(current) + suffix);
  return <motion.span ref={ref}>{display}</motion.span>;
}

export default function Stats() {
  const stats = [
    { value: "15K+", label: "Active Learners", icon: Users },
    { value: "120+", label: "Video Lectures", icon: PlayCircle },
    { value: "98%", label: "Exam Success Rate", icon: Trophy },
    { value: "45K+", label: "Mock Tests Attempted", icon: ClipboardCheck },
  ];

  return (
    <section className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 bg-[#fdfcfb] dark:bg-slate-950 border-t border-slate-200/70 dark:border-slate-800 transition-colors duration-200">
      <div className="mx-auto max-w-7xl">
        {/* Centered Crimson-Ruled Eyebrow */}
        <div className="flex items-center justify-center gap-3 mb-8 sm:mb-10">
          <span className="w-10 h-[1.5px] bg-[#991b1b]/60" />
          <span className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#991b1b] dark:text-red-400">
            Our Impact
          </span>
          <span className="w-10 h-[1.5px] bg-[#991b1b]/60" />
        </div>

        {/* Clean 4-Column Horizontal Impact Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
          {stats.map((stat, idx) => {
            const IconComp = stat.icon;
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.06 }}
                className="flex items-center justify-center gap-3.5 sm:gap-4 px-3 py-2"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#07162c]/5 dark:bg-white/10 text-[#07162c] dark:text-white flex items-center justify-center shrink-0">
                  <IconComp size={24} strokeWidth={2} />
                </div>
                <div>
                  <div className="text-2xl sm:text-3xl font-black text-[#07162c] dark:text-white tracking-tight font-mono leading-none">
                    <AnimatedCounter value={stat.value} />
                  </div>
                  <div className="text-xs sm:text-[13px] font-semibold text-slate-600 dark:text-slate-400 mt-1">
                    {stat.label}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
