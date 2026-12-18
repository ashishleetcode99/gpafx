/**
 * API Client & Network Service
 * Handles unified API requests to Next.js API endpoints with graceful offline/client fallback
 */
import { getPublishedTests, addPublishedTest, getTestById as getLocalTestById, getPublishedVideos, addPublishedVideo, recordAttempt as recordLocalAttempt } from "@/utils/content-store";
import { mockCourses, freeNotes, clientParticipantsRoster } from "@/data/mock-data";
const BASE_API_URL = typeof window !== "undefined" ? "/api" : (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api");

function getAuthHeaders(extra = {}) {
    const token = typeof window !== "undefined" ? localStorage.getItem("gpa_auth_token") : null;
    return {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extra,
    };
}
// ================= COURSES =================
export async function createCourseApi(courseData) {
    const res = await fetch(`${BASE_API_URL}/courses`, {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(courseData),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to create course");
    }
    return json.data;
}

export async function updateCourseApi(id, updates) {
    const res = await fetch(`${BASE_API_URL}/courses/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(updates),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update course");
    }
    return json.data;
}

export async function deleteCourseApi(id) {
    const res = await fetch(`${BASE_API_URL}/courses/${encodeURIComponent(id)}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to delete course");
    }
    return true;
}

export async function fetchCourses(category, query) {
    try {
        const params = new URLSearchParams();
        if (category && category.toLowerCase() !== "all")
            params.set("category", category);
        if (query)
            params.set("q", query);
        const res = await fetch(`${BASE_API_URL}/courses?${params.toString()}`, { cache: "no-store" });
        if (!res.ok)
            throw new Error("Failed to fetch courses");
        const json = await res.json();
        return json.data || [];
    }
    catch (error) {
        console.warn("fetchCourses fallback to mockCourses:", error);
        let list = [...mockCourses];
        if (category && category.toLowerCase() !== "all") {
            list = list.filter((c) => c.category.toLowerCase() === category.toLowerCase());
        }
        return list;
    }
}
export async function fetchCourseById(idOrSlug) {
    try {
        const res = await fetch(`${BASE_API_URL}/courses/${idOrSlug}`, { cache: "no-store" });
        if (!res.ok)
            throw new Error(`Failed to fetch course ${idOrSlug}`);
        const json = await res.json();
        return json.data || null;
    }
    catch (error) {
        console.warn("fetchCourseById fallback to mockCourses:", error);
        return mockCourses.find((c) => c.id === idOrSlug || c.slug === idOrSlug) || null;
    }
}
// ================= ENROLLMENTS =================
export async function fetchEnrollments(userId) {
    try {
        const res = await fetch(`${BASE_API_URL}/enrollments?userId=${encodeURIComponent(userId)}`, {
            headers: getAuthHeaders({ "x-user-id": userId }),
            cache: "no-store",
        });
        if (!res.ok)
            throw new Error("Failed to fetch enrollments");
        const json = await res.json();
        return json.data || [];
    }
    catch (error) {
        console.warn("fetchEnrollments fallback:", error);
        return [];
    }
}
export async function submitEnrollment(userId, courseId) {
    try {
        const res = await fetch(`${BASE_API_URL}/enrollments`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ userId, courseId }),
        });
        return await res.json();
    }
    catch (error) {
        console.error("submitEnrollment error:", error);
        return { success: false, message: "Unable to complete enrollment. Please try again." };
    }
}
// ================= MOCK TESTS =================
export async function fetchMockTests(category) {
    try {
        const params = new URLSearchParams();
        if (category && category.toLowerCase() !== "all")
            params.set("category", category);
        const res = await fetch(`${BASE_API_URL}/mock-tests?${params.toString()}`, { cache: "no-store" });
        if (!res.ok)
            throw new Error("Failed to fetch mock tests");
        const json = await res.json();
        return json.data || getPublishedTests();
    }
    catch (error) {
        console.warn("fetchMockTests fallback to local store:", error);
        return getPublishedTests();
    }
}
export async function fetchMockTestById(id, mode) {
    try {
        const qs = mode ? `?mode=${encodeURIComponent(mode)}` : "";
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(id)}${qs}`, { cache: "no-store" });
        if (!res.ok)
            throw new Error(`Failed to fetch mock test ${id}`);
        const json = await res.json();
        return json.data || getLocalTestById(id);
    }
    catch (error) {
        console.warn("fetchMockTestById fallback to local store:", error);
        return getLocalTestById(id);
    }
}
export async function fetchExamSessionApi(testId) {
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(testId)}/session`, {
            headers: getAuthHeaders(),
            cache: "no-store",
        });
        if (res.ok) {
            const json = await res.json();
            if (json.success && json.data) return json.data;
        }
    } catch (error) {
        console.warn("fetchExamSessionApi fallback:", error);
    }
    if (typeof window !== "undefined") {
        try {
            const raw = localStorage.getItem(`gpa_cbt_session_${testId}`);
            if (raw) return JSON.parse(raw);
        } catch {}
    }
    return null;
}
export async function syncExamSessionApi(testId, state) {
    if (typeof window !== "undefined") {
        try {
            localStorage.setItem(`gpa_cbt_session_${testId}`, JSON.stringify({
                ...state,
                testId,
                lastSyncedAt: new Date().toISOString(),
            }));
        } catch {}
    }
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(testId)}/session/sync`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(state),
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 429) {
            return { ok: false, rateLimited: true, retryAfterSeconds: json.retryAfterSeconds || 15 };
        }
        if (res.ok && json.success) {
            return { ok: true, syncedAt: json.syncedAt || json.data?.lastSyncedAt, data: json.data };
        }
        return { ok: false, message: json.message };
    } catch (error) {
        return { ok: false, offline: true };
    }
}
export async function submitMockTest(arg1, arg2) {
    const payload = typeof arg1 === "string" ? { ...(arg2 || {}), testId: arg1 } : (arg1 || {});
    if (typeof window !== "undefined") {
        try { localStorage.removeItem(`gpa_cbt_session_${payload.testId}`); } catch {}
    }
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(payload.testId)}/submit`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (json.success && json.data) {
            // Also sync to localStorage attempt history
            recordLocalAttempt(payload.studentId, {
                testId: payload.testId,
                testTitle: json.data.testTitle,
                score: json.data.score,
                totalMarks: json.data.totalMarks,
                accuracy: json.data.accuracy,
                timeSpent: json.data.timeSpent,
                submittedAt: json.data.submittedAt,
                resultsReleased: json.data.resultsReleased,
                pendingRelease: json.data.pendingRelease,
            });
            if (typeof window !== "undefined") {
                localStorage.setItem(`gpa_test_result_${payload.testId}`, JSON.stringify(json.data));
            }
            return json.data;
        }
    }
    catch (error) {
        console.warn("submitMockTest server call failed, evaluating locally:", error);
    }
    // Local fallback evaluation
    const test = getLocalTestById(payload.testId);
    let correctCount = 0;
    let wrongCount = 0;
    test?.questions.forEach((q, idx) => {
        const sel = payload.selectedAnswers[idx];
        if (sel !== undefined) {
            if (sel === q.correctAnswer)
                correctCount++;
            else
                wrongCount++;
        }
    });
    const score = Math.max(0, correctCount * 1.0 - wrongCount * 0.25);
    const attemptedCount = Object.keys(payload.selectedAnswers).length;
    const accuracy = attemptedCount > 0 ? Math.round((correctCount / attemptedCount) * 100) : 0;
    const resultData = {
        testId: payload.testId,
        testTitle: test?.title || "Mock Test",
        totalQuestions: test?.questions.length || 0,
        answeredCount: attemptedCount,
        correctCount,
        wrongCount,
        unattempted: (test?.questions.length || 0) - attemptedCount,
        score: parseFloat(score.toFixed(2)),
        totalMarks: test?.totalMarks || 100,
        accuracy,
        timeSpent: payload.timeSpent,
        violations: payload.violationsCount ?? 0,
        terminated: payload.violationTerminated ?? false,
        selectedAnswers: payload.selectedAnswers,
        submittedAt: new Date().toISOString(),
    };
    recordLocalAttempt(payload.studentId, {
        testId: payload.testId,
        testTitle: resultData.testTitle,
        score: resultData.score,
        totalMarks: resultData.totalMarks,
        accuracy: resultData.accuracy,
        timeSpent: resultData.timeSpent,
        submittedAt: resultData.submittedAt,
    });
    if (typeof window !== "undefined") {
        localStorage.setItem(`gpa_test_result_${payload.testId}`, JSON.stringify(resultData));
    }
    return resultData;
}
export async function fetchMockTestResult(testId, studentId) {
    try {
        const params = studentId ? `?studentId=${encodeURIComponent(studentId)}` : "";
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(testId)}/result${params}`, {
            headers: getAuthHeaders(),
            cache: "no-store",
        });
        if (!res.ok)
            throw new Error("Failed to fetch test result");
        const json = await res.json();
        return json.data;
    }
    catch (error) {
        console.warn("fetchMockTestResult fallback to localStorage:", error);
        if (typeof window !== "undefined") {
            const stored = localStorage.getItem(`gpa_test_result_${testId}`);
            if (stored)
                return JSON.parse(stored);
        }
        return null;
    }
}
export async function fetchStudentTestHistoryApi(studentId) {
    if (!studentId) return [];
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/history/${encodeURIComponent(studentId)}`, {
            headers: getAuthHeaders(),
            cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to fetch student history");
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : [];
    } catch (error) {
        console.warn("fetchStudentTestHistoryApi error:", error);
        return [];
    }
}
// ================= TEACHER APIS =================
export async function publishTeacherTest(payload) {
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (json.success && json.data) {
            addPublishedTest(json.data);
            return json.data;
        }
    }
    catch (error) {
        console.warn("publishTeacherTest API error, saving locally:", error);
    }
    // Local fallback
    return addPublishedTest(payload);
}
export async function fetchTeacherVideos(batch) {
    try {
        const params = batch ? `?batch=${encodeURIComponent(batch)}` : "";
        const res = await fetch(`${BASE_API_URL}/teacher/videos${params}`, { cache: "no-store" });
        if (!res.ok)
            throw new Error("Failed to fetch videos");
        const json = await res.json();
        return json.data || getPublishedVideos();
    }
    catch (error) {
        console.warn("fetchTeacherVideos fallback:", error);
        return getPublishedVideos();
    }
}
export async function publishTeacherVideo(payload) {
    try {
        const res = await fetch(`${BASE_API_URL}/teacher/videos`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (json.success && json.data) {
            addPublishedVideo(json.data);
            return json.data;
        }
    }
    catch (error) {
        console.warn("publishTeacherVideo API error, saving locally:", error);
    }
    return addPublishedVideo({
        id: `vid_${Date.now()}`,
        title: payload.title,
        youtubeUrl: payload.youtubeUrl,
        batch: payload.batch,
        createdBy: payload.createdBy || "tch_1",
        views: 0,
        publishedAt: new Date().toISOString(),
    });
}
export async function fetchTeacherSubmissions(testId) {
    try {
        const url = testId
            ? `${BASE_API_URL}/teacher/submissions?testId=${encodeURIComponent(testId)}`
            : `${BASE_API_URL}/teacher/submissions`;
        const res = await fetch(url, { headers: getAuthHeaders(), cache: "no-store" });
        if (!res.ok)
            throw new Error("Failed to fetch submissions");
        const json = await res.json();
        if (json.success && Array.isArray(json.data)) return json.data;
        return clientParticipantsRoster || [];
    }
    catch (error) {
        console.warn("fetchTeacherSubmissions fallback to client roster:", error);
        return clientParticipantsRoster || [];
    }
}
export async function toggleMockTestResults(testId, released) {
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/${testId}/release-results`, {
            method: "PATCH",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(typeof released === "boolean" ? { released } : {}),
        });
        return await res.json();
    } catch (error) {
        console.error("toggleMockTestResults error:", error);
        return { success: false, message: error.message };
    }
}
export async function fetchMockTestParticipants(testId) {
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/${testId}/participants`, { headers: getAuthHeaders(), cache: "no-store" });
        if (!res.ok) throw new Error("Failed to fetch test participants");
        const json = await res.json();
        return json.data || [];
    } catch (error) {
        console.warn("fetchMockTestParticipants error:", error);
        return [];
    }
}
export async function deleteTestAttemptApi(attemptId) {
    const res = await fetch(`${BASE_API_URL}/mock-tests/attempts/${encodeURIComponent(attemptId)}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to delete student result");
    }
    return true;
}
export async function fetchExamSettingsApi() {
    try {
        const res = await fetch(`${BASE_API_URL}/settings/exam`, {
            headers: getAuthHeaders(),
            cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to load exam settings");
        const json = await res.json();
        return json.data || { teacherCanReleaseResults: false };
    } catch (error) {
        console.warn("fetchExamSettingsApi fallback:", error);
        return { teacherCanReleaseResults: false };
    }
}
export async function updateExamSettingsApi(settings) {
    const res = await fetch(`${BASE_API_URL}/settings/exam`, {
        method: "PUT",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(settings),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to update exam settings");
    }
    return json.data;
}
export async function fetchQuestionBankApi({ section, stream, q } = {}) {
    try {
        const params = new URLSearchParams();
        if (section && section !== "All") params.set("section", section);
        if (stream && stream !== "All") params.set("stream", stream);
        if (q) params.set("q", q);
        const res = await fetch(`${BASE_API_URL}/teacher/question-bank?${params.toString()}`, {
            headers: getAuthHeaders(),
            cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to fetch Question Bank");
        const json = await res.json();
        return Array.isArray(json.data) ? json.data : [];
    } catch (error) {
        console.warn("fetchQuestionBankApi error:", error);
        return [];
    }
}
export async function saveToQuestionBankApi(payload) {
    const res = await fetch(`${BASE_API_URL}/teacher/question-bank`, {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save questions to Question Bank");
    }
    return json.data;
}
export async function deleteQuestionBankItemApi(questionId) {
    const res = await fetch(`${BASE_API_URL}/teacher/question-bank/${encodeURIComponent(questionId)}`, {
        method: "DELETE",
        headers: getAuthHeaders(),
    });
    const json = await res.json();
    if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to delete question from Question Bank");
    }
    return true;
}
// ================= STUDY NOTES =================
export async function fetchNotes(category) {
    try {
        const params = category && category.toLowerCase() !== "all" ? `?category=${encodeURIComponent(category)}` : "";
        const res = await fetch(`${BASE_API_URL}/notes${params}`, { cache: "no-store" });
        if (!res.ok)
            throw new Error("Failed to fetch notes");
        const json = await res.json();
        return json.data || freeNotes;
    }
    catch (error) {
        console.warn("fetchNotes error, using freeNotes:", error);
        return freeNotes;
    }
}

// ================= PAYMENT & ENROLLMENT CRM =================
const DEFAULT_PAYMENT_SETTINGS = {
    upiId: "gyanprapti@okaxis",
    payeeName: "Gyan Prapti Academy",
    qrImageUrl: "/images/payment-qr.jpg",
    instructions: "Scan QR using any UPI App (GPay, PhonePe, Paytm, BHIM). After payment, enter the 12-digit UTR / Reference ID below for instant admin verification.",
};

export async function fetchPaymentSettings() {
    try {
        const res = await fetch(`${BASE_API_URL}/settings/payment`, { cache: "no-store" });
        if (!res.ok) throw new Error("Failed to fetch payment settings");
        const json = await res.json();
        return json.data || DEFAULT_PAYMENT_SETTINGS;
    } catch (error) {
        console.warn("fetchPaymentSettings fallback to default:", error);
        return DEFAULT_PAYMENT_SETTINGS;
    }
}

export async function updatePaymentSettings(settings) {
    try {
        const res = await fetch(`${BASE_API_URL}/settings/payment`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(settings),
        });
        return await res.json();
    } catch (error) {
        console.error("updatePaymentSettings error:", error);
        return { success: false, message: error.message || "Failed to update payment settings" };
    }
}

export async function submitCoursePayment(data) {
    try {
        const res = await fetch(`${BASE_API_URL}/enrollments/submit-payment`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(data),
        });
        return await res.json();
    } catch (error) {
        console.error("submitCoursePayment error:", error);
        return {
            success: false,
            message: "Unable to reach payment verification server. Please check your connection and retry.",
        };
    }
}

export async function fetchEnrollmentStatus(userId, courseId) {
    try {
        const params = new URLSearchParams({
            userId: userId || "",
            courseId: courseId || "",
        });
        const res = await fetch(`${BASE_API_URL}/enrollments/status?${params.toString()}`, {
            headers: getAuthHeaders(userId ? { "x-user-id": userId } : {}),
            cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to fetch enrollment status");
        return await res.json();
    } catch (error) {
        console.warn("fetchEnrollmentStatus fallback:", error);
        return { success: true, status: "NONE", enrollment: null };
    }
}

export async function fetchAllEnrollments(filters = {}) {
    try {
        const params = new URLSearchParams();
        if (filters.userId) params.set("userId", filters.userId);
        if (filters.status && filters.status.toLowerCase() !== "all") params.set("status", filters.status);
        if (filters.courseId && filters.courseId.toLowerCase() !== "all") params.set("courseId", filters.courseId);

        const res = await fetch(`${BASE_API_URL}/enrollments?${params.toString()}`, {
            headers: getAuthHeaders(),
            cache: "no-store",
        });
        if (!res.ok) throw new Error("Failed to fetch enrollments");
        const json = await res.json();
        return json.data || [];
    } catch (error) {
        console.warn("fetchAllEnrollments fallback:", error);
        return [];
    }
}

export async function updateEnrollmentStatus(enrollmentId, status, notes = "", verifiedBy = "Admin") {
    try {
        const res = await fetch(`${BASE_API_URL}/enrollments/${enrollmentId}/status`, {
            method: "PATCH",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify({ status, notes, verifiedBy }),
        });
        return await res.json();
    } catch (error) {
        console.error("updateEnrollmentStatus error:", error);
        return { success: false, message: error.message || "Failed to update enrollment status" };
    }
}

// ================= NOTIFICATIONS (MNC ENTERPRISE ARCHITECTURE) =================
const DEFAULT_NOTIFICATIONS = [
  {
    id: "notif_1",
    title: "Live Masterclass Today at 5:00 PM",
    message: "Dr. Rajesh Kumar will conduct an exclusive live session on 'Vedic Maths & Speed Syllogism Shortcuts' for CSAT & Banking Aspirants.",
    category: "classes",
    targetAudience: "all",
    senderRole: "teacher",
    senderName: "Dr. Rajesh Kumar (Faculty Lead)",
    priority: "urgent",
    actionUrl: "/courses",
    createdAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    readBy: []
  },
  {
    id: "notif_2",
    title: "🏆 Test Paper Released: SBI PO Prelims Mock #04",
    message: "New full-length 100-question CBT mock exam has been released by Exam Control. 120-minute timer with real-time negative marking active.",
    category: "exams",
    targetAudience: "students",
    senderRole: "admin",
    senderName: "GPA Examination Wing",
    priority: "high",
    actionUrl: "/mock-tests",
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    readBy: []
  },
  {
    id: "notif_3",
    title: "📚 New Study Material: CSAT Quant Formula Sheet 2026",
    message: "High-yield 45-page formula handbook and shortcut PDF uploaded to Study Materials Library. Available for instant download.",
    category: "materials",
    targetAudience: "all",
    senderRole: "teacher",
    senderName: "Prof. Ananya Sen",
    priority: "normal",
    actionUrl: "/study-materials",
    createdAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
    readBy: []
  },
  {
    id: "notif_4",
    title: "✅ Enrollment Approved: UPSC CSAT Comprehensive Batch",
    message: "Your UPI QR payment has been verified by the Admin Admissions desk. Full batch video lectures & test series unlocked.",
    category: "system",
    targetAudience: "all",
    senderRole: "admin",
    senderName: "GPA Central Admissions Desk",
    priority: "high",
    actionUrl: "/dashboard/student",
    createdAt: new Date(Date.now() - 36 * 3600 * 1000).toISOString(),
    readBy: []
  },
  {
    id: "notif_5",
    title: "📢 Semester Test Paper Submission Window Open",
    message: "All teachers can now build and activate custom exam papers using the new XML & Excel file importer in the Faculty Hub.",
    category: "announcements",
    targetAudience: "teachers",
    senderRole: "admin",
    senderName: "Academic Dean Office",
    priority: "normal",
    actionUrl: "/dashboard/teacher?tab=builder",
    createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
    readBy: []
  }
];

export async function fetchNotifications({ role = "all", userId = "", category = "all" } = {}) {
  try {
    const params = new URLSearchParams();
    if (role) params.set("role", role);
    if (userId) params.set("userId", userId);
    if (category && category !== "all") params.set("category", category);

    const res = await fetch(`${BASE_API_URL}/notifications?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch notifications");
    const json = await res.json();
    return json;
  } catch (err) {
    console.warn("fetchNotifications fallback to local cache:", err);
    // Filter local fallback
    const filtered = DEFAULT_NOTIFICATIONS.filter(n => {
      const matchAudience = n.targetAudience === 'all' || (role && n.targetAudience === role) || role === 'admin' || (userId && n.targetAudience === userId);
      const matchCategory = !category || category === 'all' || n.category === category;
      return matchAudience && matchCategory;
    });
    const unread = filtered.filter(n => !n.readBy || !n.readBy.includes(userId)).length;
    return { success: true, count: filtered.length, unreadCount: unread, data: filtered };
  }
}

export async function broadcastNotification(notifData) {
  try {
    const res = await fetch(`${BASE_API_URL}/notifications`, {
      method: "POST",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(notifData)
    });
    return await res.json();
  } catch (err) {
    console.error("broadcastNotification error:", err);
    return { success: false, message: err.message };
  }
}

export async function markNotificationRead(id, userId = "") {
  try {
    const res = await fetch(`${BASE_API_URL}/notifications/${id}/read`, {
      method: "PATCH",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ userId })
    });
    return await res.json();
  } catch (err) {
    console.error("markNotificationRead error:", err);
    return { success: false, message: err.message };
  }
}

export async function markAllNotificationsRead(userId = "", role = "all") {
  try {
    const res = await fetch(`${BASE_API_URL}/notifications/read-all`, {
      method: "PATCH",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ userId, role })
    });
    return await res.json();
  } catch (err) {
    console.error("markAllNotificationsRead error:", err);
    return { success: false, message: err.message };
  }
}

export async function deleteNotification(id) {
  try {
    const res = await fetch(`${BASE_API_URL}/notifications/${id}`, {
      method: "DELETE",
      headers: getAuthHeaders(),
    });
    return await res.json();
  } catch (err) {
    console.error("deleteNotification error:", err);
    return { success: false, message: err.message };
  }
}

// ================= ADMIN USER & AUDIT ENDPOINTS =================
export async function fetchAllUsersAdmin() {
  try {
    const res = await fetch(`${BASE_API_URL}/auth/users`, {
      headers: getAuthHeaders(),
      cache: "no-store",
    });
    if (!res.ok) throw new Error("Unauthorized or failed to fetch users");
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    console.warn("fetchAllUsersAdmin error:", err);
    return null;
  }
}

export async function banUserAdmin(userId, banned, reason) {
  try {
    const res = await fetch(`${BASE_API_URL}/auth/users/${userId}/ban`, {
      method: "PUT",
      headers: getAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ banned, reason }),
    });
    return await res.json();
  } catch (err) {
    return { success: false, message: err.message };
  }
}

export async function fetchAuditLogsAdmin() {
  try {
    const res = await fetch(`${BASE_API_URL}/auth/audit-logs`, {
      headers: getAuthHeaders(),
      cache: "no-store",
    });
    if (!res.ok) throw new Error("Failed to fetch audit logs");
    const json = await res.json();
    return json.data || [];
  } catch (err) {
    console.warn("fetchAuditLogsAdmin error:", err);
    return [];
  }
}
