import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, getStoredToken } from "@/context/AuthContext";
import DashboardSidebar from "@/components/DashboardSidebar";
import { PageTransition } from "@/components/MotionPrimitives";

function roleHome(role) {
  return role === "admin"
    ? "/dashboard/admin"
    : role === "teacher"
    ? "/dashboard/teacher"
    : "/dashboard/student";
}

export default function DashboardLayout({ children, requiredRole }) {
  const { user, authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (authLoading) return;
    const token = getStoredToken();
    if (!token || !user) {
      router.replace("/login");
      return;
    }
    if (requiredRole && user.role !== requiredRole) {
      router.replace(roleHome(user.role));
    }
  }, [user, authLoading, router, requiredRole]);

  if (authLoading || !user || (requiredRole && user.role !== requiredRole)) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden animate-pulse p-1 bg-white border border-slate-200 shadow-md">
            <img src="/gpa-emblem.svg" alt="GPA Logo" className="w-full h-full object-contain" />
          </div>
          <p className="text-xs font-bold text-slate-500 dark:text-slate-400">Verifying session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row min-h-dvh lg:h-dvh bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 overflow-x-clip lg:overflow-hidden transition-colors duration-200">
      <DashboardSidebar />
      <main className="flex-1 w-full min-w-0 lg:overflow-y-auto p-4 sm:p-6 lg:p-8">
        {user.mustChangePassword && (
          <p className="mb-5 p-4 rounded-2xl border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-sm text-amber-900 dark:text-amber-200">
            The academy made your first password. Set your own one now.{" "}
            <Link href={`/dashboard/${user.role}/profile`} className="font-bold underline">Open my profile</Link>
          </p>
        )}
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
