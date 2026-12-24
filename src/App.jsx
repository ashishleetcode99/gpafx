import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation, useParams } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { fetchCoursePreview } from "@/api/apiClient";

// Eager Home for fastest FCP/LCP, lazy-loaded routes for code splitting
import Home from "@/pages/Home";
const About = lazy(() => import("@/pages/About"));
const Contact = lazy(() => import("@/pages/Contact"));
import CourseLoader from "@/components/CourseLoader";
const Courses = lazy(() => import("@/pages/Courses"));
const CourseDetailsPage = lazy(() => import("@/pages/CourseDetails"));
const CoursePaymentPage = lazy(() => import("@/pages/CoursePayment"));
const CourseLearnPage = lazy(() => import("@/pages/CourseLearn"));
const FreeNotes = lazy(() => import("@/pages/FreeNotes"));
const Careers = lazy(() => import("@/pages/Careers"));
const MockTests = lazy(() => import("@/pages/MockTests"));
const TakeTestPage = lazy(() => import("@/pages/TakeTest"));
const TestResultPage = lazy(() => import("@/pages/TestResult"));
const Login = lazy(() => import("@/pages/Login"));
const Register = lazy(() => import("@/pages/Register"));
const ForgotPassword = lazy(() => import("@/pages/ForgotPassword"));
const StudentDashboard = lazy(() => import("@/pages/StudentDashboard"));
const TeacherDashboard = lazy(() => import("@/pages/TeacherDashboard"));
const AdminDashboard = lazy(() => import("@/pages/AdminDashboard"));
const ProfileForm = lazy(() => import("@/components/ProfileForm"));

// Dashboard subpages & Layout
const DashboardHomePage = lazy(() => import("@/pages/DashboardHome"));
const DashboardLayout = lazy(() => import("@/components/DashboardLayout"));
const ManageCoursesPage = lazy(() => import("@/pages/ManageCourses"));
const CreateCoursePage = lazy(() => import("@/pages/CreateCourse"));
const NotFound = lazy(() => import("@/pages/NotFound"));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950" role="status" aria-label="Loading page">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 rounded-full border-3 border-red-600 border-t-transparent animate-spin" />
        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Loading...</span>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const id = hash.replace("#", "");
      // slight delay to ensure destination elements are mounted
      setTimeout(() => {
        const element = document.getElementById(id);
        if (element) {
          element.scrollIntoView({ behavior: "smooth" });
          return;
        }
        window.scrollTo(0, 0);
      }, 50);
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function CourseDetailsRoute() {
  const params = useParams();
  return <CourseLoader slug={params.slug}>{(course) => <CourseDetailsPage course={course} />}</CourseLoader>;
}

function CoursePreviewRoute() {
  const params = useParams();
  return <CourseLoader slug={params.slug} load={fetchCoursePreview}>{(course) => <CourseDetailsPage course={course} preview />}</CourseLoader>;
}

function CoursePaymentRoute() {
  const params = useParams();
  return <CourseLoader slug={params.slug}>{(course) => <CoursePaymentPage course={course} />}</CourseLoader>;
}

function CourseLearnRoute() {
  const params = useParams();
  return <CourseLoader slug={params.slug}>{(course) => <CourseLearnPage course={course} />}</CourseLoader>;
}

function TakeTestRoute() {
  const params = useParams();
  return <TakeTestPage params={params} />;
}

function TestResultRoute() {
  const params = useParams();
  return <TestResultPage params={params} />;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <ScrollToTop />
          <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Pages */}
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/courses" element={<Courses />} />
            <Route path="/courses/:slug" element={<CourseDetailsRoute />} />
            <Route path="/courses/:slug/preview" element={<CoursePreviewRoute />} />
            <Route path="/courses/:slug/payment" element={<CoursePaymentRoute />} />
            <Route path="/courses/:slug/learn" element={<CourseLearnRoute />} />
            <Route path="/study-materials" element={<FreeNotes />} />
            <Route path="/free-notes" element={<Navigate to="/study-materials" replace />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/current-affairs" element={<Navigate to="/careers" replace />} />
            <Route path="/mock-tests" element={<MockTests />} />
            <Route path="/mock-tests/:id/take" element={<TakeTestRoute />} />
            <Route path="/mock-tests/:id/result" element={<TestResultRoute />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            {/* Dashboard & Portals */}
            <Route
              path="/dashboard"
              element={
                <DashboardLayout>
                  <DashboardHomePage />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/student"
              element={
                <DashboardLayout requiredRole="student">
                  <StudentDashboard />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/student/profile"
              element={
                <DashboardLayout requiredRole="student">
                  <ProfileForm role="student" />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/teacher"
              element={
                <DashboardLayout requiredRole="teacher">
                  <TeacherDashboard />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/teacher/profile"
              element={
                <DashboardLayout requiredRole="teacher">
                  <ProfileForm role="teacher" />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/admin"
              element={
                <DashboardLayout requiredRole="admin">
                  <AdminDashboard />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/admin/manage-courses"
              element={
                <DashboardLayout requiredRole="admin">
                  <ManageCoursesPage />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/admin/create-course"
              element={
                <DashboardLayout requiredRole="admin">
                  <CreateCoursePage />
                </DashboardLayout>
              }
            />
            <Route
              path="/dashboard/admin/manage-students"
              element={<Navigate to="/dashboard/admin?tab=students" replace />}
            />
            <Route
              path="/dashboard/admin/manage-teachers"
              element={<Navigate to="/dashboard/admin?tab=teachers" replace />}
            />
            <Route
              path="/dashboard/admin/upload-notes"
              element={<Navigate to="/study-materials" replace />}
            />
            <Route
              path="/dashboard/admin/analytics"
              element={<Navigate to="/dashboard/admin" replace />}
            />
            <Route path="/admin" element={<Navigate to="/dashboard/admin" replace />} />

            {/* 404 Catch-All */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
    </MotionConfig>
  );
}
