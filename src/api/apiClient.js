/**
 * API Client & Network Service
 * Handles unified API requests to Next.js API endpoints with graceful offline/client fallback
 */
import { getPublishedTests, addPublishedTest, getTestById as getLocalTestById, getPublishedVideos, addPublishedVideo, recordAttempt as recordLocalAttempt } from "@/utils/content-store";
import { freeNotes } from "@/data/mock-data";
import { withUnsentAnswers } from "@/utils/examSession";
import { getStoredToken, getStoredUser } from "@/utils/authSession";
const BASE_API_URL = typeof window !== "undefined" ? "/api" : (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api");

function getAuthHeaders(extra = {}) {
    const token = getStoredToken();
    return {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...extra,
    };
}
// ================= COURSES =================
// Everything here throws on failure, so a page never shows sample courses as if they were real.
const sendJson = (method, path, body, fallbackMessage) =>
    requestJson(path, {
        method,
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(body ?? {}),
    }, fallbackMessage);

const getJson = (path, fallbackMessage) => requestJson(path, { headers: getAuthHeaders() }, fallbackMessage);

const courseUrl = (id) => `/courses/${encodeURIComponent(id)}`;

export const createCourseApi = (course) => sendJson("POST", "/courses", course, "The course was not saved. Please try again.");
export const updateCourseApi = (id, updates) => sendJson("PUT", courseUrl(id), updates, "The course was not saved. Please try again.");
export const deleteCourseApi = (id) => sendJson("DELETE", courseUrl(id), null, "The course was not deleted. Please try again.");

/** Courses on sale. An admin also gets hidden and unapproved ones. */
export const fetchCourses = () => getJson("/courses", "Courses could not be loaded.");

/** One course, or null when it does not exist or is not open to this viewer. */
export async function fetchCourseById(idOrSlug) {
    let res;
    try {
        res = await fetch(`${BASE_API_URL}${courseUrl(idOrSlug)}`, { headers: getAuthHeaders(), cache: "no-store" });
    } catch {
        throw new Error("Could not reach the server. Check your connection and try again.");
    }
    if (res.status === 404) return null;
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.data) throw new Error(json.message || "This course could not be loaded.");
    return json.data;
}

export const fetchCourseLectures = async (courseId) =>
    (await getJson(courseUrl(courseId), "Lectures could not be loaded.")).videos || [];
/** A course with its latest edits, as a visitor will see it. For its teacher and admins. */
export const fetchCoursePreview = (id) => getJson(`${courseUrl(id)}/preview`, "The preview could not be loaded.");
export const saveCourseLectures = (courseId, lectures) =>
    sendJson("PUT", `${courseUrl(courseId)}/lectures`, { lectures }, "The lectures were not saved. Please try again.");

// Teacher sends a course to the admin, who approves or rejects it
export const fetchMyCourses = () => getJson("/courses/mine", "Your courses could not be loaded.");
export const submitCourseForApproval = (id) => sendJson("POST", `${courseUrl(id)}/submit`, null, "The course was not sent. Please try again.");
export const fetchCourseApprovals = () => getJson("/courses/approvals", "Courses waiting for approval could not be loaded.");
export const reviewCourse = (id, decision, note) => sendJson("POST", `${courseUrl(id)}/review`, { decision, note }, "The decision was not saved. Please try again.");

/** Notes, extra videos and tests that belong to one course. */
export async function fetchCourseMaterials(courseId) {
    const query = `?courseId=${encodeURIComponent(courseId)}`;
    const message = "Study material could not be loaded.";
    const [notes, videos, tests] = await Promise.all([
        getJson(`/notes${query}`, message),
        getJson(`/teacher/videos${query}`, message),
        getJson("/mock-tests", message),
    ]);
    return { notes, videos, tests: tests.filter((t) => t.courseId === courseId) };
}
export const createNote = (note) => sendJson("POST", "/notes", note, "The note was not saved. Please try again.");
export const deleteNote = (id) => sendJson("DELETE", `/notes/${encodeURIComponent(id)}`, null, "The note was not deleted. Please try again.");

// ================= COUPONS =================
export const checkCoupon = (courseId, code) => sendJson("POST", "/coupons/check", { courseId, code }, "The coupon could not be checked. Please try again.");
export const fetchCoupons = () => getJson("/coupons", "Coupons could not be loaded.");
export const createCoupon = (coupon) => sendJson("POST", "/coupons", coupon, "The coupon was not saved. Please try again.");
export const setCouponActive = (id, active) => sendJson("PATCH", `/coupons/${encodeURIComponent(id)}`, { active }, "The coupon was not changed. Please try again.");

// ================= TESTIMONIALS =================
const testimonialUrl = (id) => `/testimonials/${encodeURIComponent(id)}`;
export const fetchTestimonials = () => getJson("/testimonials", "Testimonials could not be loaded.");
export const createTestimonial = (testimonial) => sendJson("POST", "/testimonials", testimonial, "The testimonial was not saved. Please try again.");
export const updateTestimonial = (id, testimonial) => sendJson("PUT", testimonialUrl(id), testimonial, "The testimonial was not saved. Please try again.");
export const deleteTestimonial = (id) => sendJson("DELETE", testimonialUrl(id), null, "The testimonial was not deleted. Please try again.");

// ================= MOCK TESTS =================
export async function fetchMockTests(category) {
    try {
        const params = new URLSearchParams();
        if (category && category.toLowerCase() !== "all")
            params.set("category", category);
        const res = await fetch(`${BASE_API_URL}/mock-tests?${params.toString()}`, { headers: getAuthHeaders(), cache: "no-store" });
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
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(id)}${qs}`, { headers: getAuthHeaders(), cache: "no-store" });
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
// Both throw on failure: an exam must never open with a sample paper instead of the real one.
export const fetchExamInfo = (testId) =>
    requestJson(`/mock-tests/${encodeURIComponent(testId)}?mode=take`, { headers: getAuthHeaders() }, "This test could not be loaded.");

export async function startExam(testId) {
    const started = await requestJson(`/mock-tests/${encodeURIComponent(testId)}/start`, { method: "POST", headers: getAuthHeaders() }, "The test could not be started. Please try again.");
    return { ...started, session: withUnsentAnswers(started.session, readLocalSession(testId), currentUserId()) };
}

// Marks whose exam a locally saved session belongs to, for shared computers
const currentUserId = () => getStoredUser()?.id || null;

const localSessionKey = (testId) => `gpa_cbt_session_${testId}`;

function readLocalSession(testId) {
    try {
        return JSON.parse(localStorage.getItem(localSessionKey(testId)));
    } catch (error) {
        console.warn("Could not read the answers kept in this browser:", error);
        return null;
    }
}

function writeLocalSession(testId, session) {
    try {
        localStorage.setItem(localSessionKey(testId), session);
    } catch (error) {
        console.warn("Could not keep the answers in this browser:", error);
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
            if (json.success) return withUnsentAnswers(json.data || null, readLocalSession(testId), currentUserId());
        }
    } catch (error) {
        console.warn("fetchExamSessionApi fallback:", error);
    }
    const saved = readLocalSession(testId);
    return saved && saved.ownerId === currentUserId() ? saved : null;
}
export async function syncExamSessionApi(testId, state) {
    // Kept as unsent until the server confirms, so a refresh does not lose these answers
    const local = { ...state, testId, ownerId: currentUserId(), unsent: true };
    const kept = JSON.stringify(local);
    writeLocalSession(testId, kept);
    try {
        const res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(testId)}/session/sync`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(state),
            keepalive: document.hidden, // a warning sent while the page closes still arrives
        });
        const json = await res.json().catch(() => ({}));
        if (res.status === 429) {
            return { ok: false, rateLimited: true, retryAfterSeconds: json.retryAfterSeconds || 15 };
        }
        if (res.ok && json.success) {
            const syncedAt = json.syncedAt || json.data?.lastSyncedAt;
            // Unless newer answers were kept while this request was on its way
            if (localStorage.getItem(localSessionKey(testId)) === kept) {
                writeLocalSession(testId, JSON.stringify({ ...local, unsent: false, lastSyncedAt: syncedAt }));
            }
            return { ok: true, syncedAt, data: json.data };
        }
        return { ok: false, message: json.message || "The server could not save your answers." };
    } catch (error) {
        return { ok: false, message: "Could not reach the server. Check your internet." };
    }
}
// Grading happens only on the server. Throws when the submission was not accepted,
// keeping the saved session so the student can retry without losing answers.
export async function submitMockTest(payload) {
    let res;
    try {
        res = await fetch(`${BASE_API_URL}/mock-tests/${encodeURIComponent(payload.testId)}/submit`, {
            method: "POST",
            headers: getAuthHeaders({ "Content-Type": "application/json" }),
            body: JSON.stringify(payload),
        });
    } catch {
        throw new Error("Could not reach the server. Check your connection and try again.");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success || !json.data) {
        throw new Error(json.message || "The server could not accept your test. Please try again.");
    }
    try {
        localStorage.removeItem(localSessionKey(payload.testId));
        localStorage.setItem(`gpa_test_result_${payload.testId}`, JSON.stringify(json.data));
    } catch {}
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
    return json.data;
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
// Throws when the server did not save the test: students can only take what is on the server.
export async function publishTeacherTest(payload) {
    const saved = await requestJson("/mock-tests", {
        method: "POST",
        headers: getAuthHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
    }, "The test could not be published. Please try again.");
    addPublishedTest(saved);
    return saved;
}
/** A published test with its answers, for its teacher. Throws rather than opening an old local copy. */
export const fetchTestForEdit = (id) => getJson(`/mock-tests/${encodeURIComponent(id)}`, "The test could not be opened. Please try again.");
export const updateTeacherTest = (id, changes) =>
    sendJson("PUT", `/mock-tests/${encodeURIComponent(id)}`, changes, "The changes were not saved. Please try again.");
export async function fetchTeacherVideos(batch) {
    try {
        const params = batch ? `?batch=${encodeURIComponent(batch)}` : "";
        const res = await fetch(`${BASE_API_URL}/teacher/videos${params}`, { headers: getAuthHeaders(), cache: "no-store" });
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
// Throws when the server did not save the video: students can only watch what is on the server.
export async function publishTeacherVideo(payload) {
    const saved = await sendJson("POST", "/teacher/videos", payload, "The video could not be assigned. Please try again.");
    addPublishedVideo(saved);
    return saved;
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
        return [];
    }
    catch (error) {
        console.warn("fetchTeacherSubmissions error:", error);
        return [];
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
        const res = await fetch(`${BASE_API_URL}/notes${params}`, { headers: getAuthHeaders(), cache: "no-store" });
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
// Throws when the settings cannot be loaded: a guessed UPI ID would send money
// to the wrong account.
export async function fetchPaymentSettings() {
    const res = await fetch(`${BASE_API_URL}/settings/payment`, { cache: "no-store" });
    if (!res.ok) throw new Error("Failed to fetch payment settings");
    const json = await res.json();
    if (!json.data?.upiId) throw new Error("Payment settings are not configured");
    return json.data;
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

// Throws on failure: "not bought" must never be a guess, or a student could pay twice.
export async function fetchEnrollmentStatus(courseId) {
    const res = await fetch(`${BASE_API_URL}/enrollments/status?courseId=${encodeURIComponent(courseId)}`, {
        headers: getAuthHeaders(),
        cache: "no-store",
    });
    if (!res.ok) throw new Error("Your course status could not be loaded.");
    return res.json();
}

// Throws on failure so the admin never mistakes an error for "no payments".
export async function fetchAllEnrollments(filters = {}) {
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
        return { success: false, message: "Could not reach the server. The decision was not saved, please try again." };
    }
}

// ================= NOTIFICATIONS (MNC ENTERPRISE ARCHITECTURE) =================
// The server decides which notifications this account may see.
// `mine` leaves out what an admin can see only because they are an admin.
export async function fetchNotifications({ mine = false } = {}) {
  const res = await fetch(`${BASE_API_URL}/notifications${mine ? "?mine=1" : ""}`, { headers: getAuthHeaders(), cache: "no-store" });
  if (!res.ok) throw new Error("Notifications could not be loaded.");
  return res.json();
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

export async function markNotificationRead(id) {
  try {
    const res = await fetch(`${BASE_API_URL}/notifications/${encodeURIComponent(id)}/read`, {
      method: "PATCH",
      headers: getAuthHeaders()
    });
    return await res.json();
  } catch (err) {
    console.error("markNotificationRead error:", err);
    return { success: false, message: err.message };
  }
}

export async function markAllNotificationsRead() {
  try {
    const res = await fetch(`${BASE_API_URL}/notifications/read-all`, {
      method: "PATCH",
      headers: getAuthHeaders()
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

export const createTeacher = (teacher) =>
    sendJson("POST", "/auth/users", { ...teacher, role: "teacher" }, "The teacher was not added. Please try again.");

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

// ================= CONTACT & CAREERS =================
// These throw on failure, so a form only reports success the server confirmed.
async function requestJson(path, options, fallbackMessage) {
    let res;
    try {
        res = await fetch(`${BASE_API_URL}${path}`, { cache: "no-store", ...options });
    } catch {
        throw new Error("Could not reach the server. Check your connection and try again.");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.success) throw new Error(json.message || fallbackMessage);
    return json.data;
}

const postJson = (path, body, fallbackMessage) =>
    requestJson(path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    }, fallbackMessage);

export const sendContactMessage = (message) =>
    postJson("/contact", message, "Your message could not be sent. Please try again.");

export const sendJobApplication = (application) =>
    postJson("/careers", application, "Your application could not be sent. Please try again.");

export const fetchContactMessages = () =>
    requestJson("/contact", { headers: getAuthHeaders() }, "Messages could not be loaded.");

export const fetchJobApplications = () =>
    requestJson("/careers", { headers: getAuthHeaders() }, "Applications could not be loaded.");

export async function fetchResume(applicationId) {
    const res = await fetch(`${BASE_API_URL}/careers/${encodeURIComponent(applicationId)}/resume`, {
        headers: getAuthHeaders(),
        cache: "no-store",
    });
    if (!res.ok) throw new Error("The resume could not be downloaded.");
    return res.blob();
}
