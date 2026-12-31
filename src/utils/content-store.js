"use client";
// v2: browsers that opened the site before launch still hold sample content under the old names
const TESTS_KEY = "gpa_published_tests_v2";
const VIDEOS_KEY = "gpa_published_videos_v2";
const HISTORY_KEY_PREFIX = "gpa_test_history_";
const PROFILE_EXTRA_PREFIX = "gpa_profile_extra_";
const USERS_KEY = "gpa_user_registry_v2";
const VIOLATIONS_PREFIX = "gpa_violations_";
const STREAK_PREFIX = "gpa_streak_";
// The older key "gpa_resources_opened_" was set by only looking at the Resources tab, so it is not read
const RESOURCES_OPENED_PREFIX = "gpa_resource_used_";
const MARQUEE_KEY = "gpa_marquee_items";
const EXAM_CATEGORIES_KEY = "gpa_exam_categories";
function readJSON(key) {
    if (typeof window === "undefined")
        return null;
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : null;
    }
    catch {
        return null;
    }
}
function writeJSON(key, value) {
    if (typeof window === "undefined")
        return;
    try {
        localStorage.setItem(key, JSON.stringify(value));
    }
    catch {
        // storage unavailable — content simply won't persist this session
    }
}
export function getPublishedTests() {
    return readJSON(TESTS_KEY) ?? [];
}
export function addPublishedTest(test) {
    const tests = [test, ...getPublishedTests()];
    writeJSON(TESTS_KEY, tests);
    return tests;
}
export function getTestById(id) {
    return getPublishedTests().find((t) => t.id === id);
}
export function getPublishedVideos() {
    return readJSON(VIDEOS_KEY) ?? [];
}
export function addPublishedVideo(video) {
    const videos = [video, ...getPublishedVideos()];
    writeJSON(VIDEOS_KEY, videos);
    return videos;
}
export function getAttemptHistory(studentId) {
    return readJSON(HISTORY_KEY_PREFIX + studentId) ?? [];
}
export function recordAttempt(studentId, summary) {
    const existing = getAttemptHistory(studentId).filter((a) => a.testId !== summary.testId);
    const history = [summary, ...existing];
    writeJSON(HISTORY_KEY_PREFIX + studentId, history);
    const tests = getPublishedTests();
    const idx = tests.findIndex((t) => t.id === summary.testId);
    // Held results come back without a score, so there is nothing to average yet
    if (idx !== -1 && typeof summary.score === "number") {
        const test = tests[idx];
        const prevAvg = parseFloat(test.avgScore);
        const nextAvg = test.submissions > 0 && !Number.isNaN(prevAvg)
            ? (prevAvg * test.submissions + summary.score) / (test.submissions + 1)
            : summary.score;
        tests[idx] = {
            ...test,
            submissions: test.submissions + 1,
            avgScore: `${nextAvg.toFixed(1)}/${test.totalMarks}`,
        };
        writeJSON(TESTS_KEY, tests);
    }
    return history;
}
export function getProfileExtra(userId) {
    return readJSON(PROFILE_EXTRA_PREFIX + userId) ?? {};
}
export function setProfileExtra(userId, extra) {
    const merged = { ...getProfileExtra(userId), ...extra };
    writeJSON(PROFILE_EXTRA_PREFIX + userId, merged);
    return merged;
}
export function getAllUsers() {
    return readJSON(USERS_KEY) ?? [];
}
export function registerUser(u) {
    const all = getAllUsers();
    const existing = all.find((x) => x.id === u.id);
    const merged = { ...u, joinedAt: existing?.joinedAt ?? new Date().toISOString(), banned: existing?.banned ?? false, banReason: existing?.banReason };
    writeJSON(USERS_KEY, [merged, ...all.filter((x) => x.id !== u.id)]);
    return merged;
}
export function isBanned(userId) {
    return getAllUsers().find((u) => u.id === userId)?.banned ?? false;
}
export function setBanStatus(userId, banned, reason) {
    const all = getAllUsers().map((u) => (u.id === userId ? { ...u, banned, banReason: banned ? reason : undefined } : u));
    writeJSON(USERS_KEY, all);
    return all;
}
export const defaultMarqueeItems = [
    { title: "UPSC CSAT (PAPER 2)", badge: "ADVANCED" },
    { title: "CAMPUS PLACEMENT 2026", badge: "NEW" },
    { title: "DEFENCE (NDA / CDS / AFCAT)", badge: "HOT" },
    { title: "BANKING (SBI & IBPS PO)", badge: "LIVE" },
    { title: "VEDIC SPEED MATHS", badge: "100% TRICKS" },
    { title: "TOPIC-WISE MOCK TESTS", badge: "120 MIN CBT" },
];
export function getMarqueeItems() {
    const stored = readJSON(MARQUEE_KEY);
    if (!stored || JSON.stringify(stored).toLowerCase().includes("ssc") || JSON.stringify(stored).toLowerCase().includes("railway")) {
        writeJSON(MARQUEE_KEY, defaultMarqueeItems);
        return defaultMarqueeItems;
    }
    return stored;
}
export function setMarqueeItems(items) {
    writeJSON(MARQUEE_KEY, items);
    return items;
}
export const defaultExamCategories = [
    {
        label: "UPSC CSAT",
        description: "High-impact CSAT preparation covering Comprehension, Logical Reasoning, and Data Interpretation.",
        path: "/courses?category=csat",
    },
    {
        label: "Placement Preparation",
        description: "Campus recruitment training: Aptitude drills, Coding, Reasoning, and Mock Interviews for top tech companies.",
        path: "/courses?category=placement",
    },
    {
        label: "Defence Exams",
        description: "Specialized coaching for NDA, CDS, AFCAT, and CAPF with military aptitude tests and SSB guidance.",
        path: "/courses?category=defence",
    },
    {
        label: "Banking Exams",
        description: "Comprehensive syllabus for SBI PO, IBPS PO, Clerk, RBI Assistant, and RRB Officer Scale I.",
        path: "/courses?category=banking",
    },
];
export function getExamCategories() {
    const stored = readJSON(EXAM_CATEGORIES_KEY);
    if (!stored || JSON.stringify(stored).toLowerCase().includes("ssc") || JSON.stringify(stored).toLowerCase().includes("railway") || JSON.stringify(stored).includes("CSAT (UPSC)")) {
        writeJSON(EXAM_CATEGORIES_KEY, defaultExamCategories);
        return defaultExamCategories;
    }
    return stored;
}
export function setExamCategories(items) {
    writeJSON(EXAM_CATEGORIES_KEY, items);
    return items;
}
function dayKey(date) {
    return date.toISOString().slice(0, 10);
}
export function getStreakData(studentId) {
    return readJSON(STREAK_PREFIX + studentId) ?? { current: 0, longest: 0, lastActiveDay: null };
}
export function touchStreak(studentId) {
    const today = dayKey(new Date());
    const existing = getStreakData(studentId);
    if (existing.lastActiveDay === today)
        return existing;
    const yesterday = dayKey(new Date(Date.now() - 86400000));
    const current = existing.lastActiveDay === yesterday ? existing.current + 1 : 1;
    const updated = { current, longest: Math.max(existing.longest, current), lastActiveDay: today };
    writeJSON(STREAK_PREFIX + studentId, updated);
    return updated;
}
export function hasOpenedResources(studentId) {
    return readJSON(RESOURCES_OPENED_PREFIX + studentId) ?? false;
}
/** Call when the student opens, plays or downloads a material, not when they only look at the list. */
export function markResourcesOpened(studentId) {
    writeJSON(RESOURCES_OPENED_PREFIX + studentId, true);
    return true;
}
export function getViolationCount(userId) {
    return readJSON(VIOLATIONS_PREFIX + userId) ?? 0;
}
export function flagViolation(userId) {
    const count = getViolationCount(userId) + 1;
    writeJSON(VIOLATIONS_PREFIX + userId, count);
    return count;
}

const FEATURED_VIDEOS_KEY = "gpa_featured_videos_v2";
export const defaultFeaturedVideos = [
    {
        id: "fv_1",
        type: "VIDEO",
        category: "GPA Official",
        badge: "MAIN CHANNEL",
        title: "Gyan Prapti Academy — Live Masterclasses & Updates",
        tagline: "Official YouTube • @gpa-gyanpraptiacademy",
        description: "Daily live sessions, exam strategy workshops, and complete concept series across all competitive exams.",
        channelUrl: "https://www.youtube.com/@gpa-gyanpraptiacademy",
        thumbnailUrl: "/images/hero-campus.webp",
        sharedBy: { name: "Gyan Prapti Academy", initial: "G", avatarBg: "bg-[#072167]" },
    },
    {
        id: "fv_2",
        type: "VIDEO",
        category: "UPSC CSAT",
        badge: "CSAT CHANNEL",
        title: "UPSC CSAT — Comprehension, Quant & Logical Reasoning",
        tagline: "Official YouTube • @gpa-csat",
        description: "Targeted CSAT Paper-II preparation with previous year paper analysis, passage tricks, and math shortcuts.",
        channelUrl: "https://www.youtube.com/@gpa-csat",
        thumbnailUrl: "/images/course-csat.webp",
        sharedBy: { name: "GPA CSAT Faculty", initial: "C", avatarBg: "bg-purple-600" },
    },
    {
        id: "fv_3",
        type: "VIDEO",
        category: "Placement Prep",
        badge: "PLACEMENT",
        title: "Placement Preparation — Aptitude, Coding & Interview Prep",
        tagline: "Official YouTube • @gpa-placementpreparation",
        description: "Campus recruitment training covering quantitative aptitude, DSA, technical MCQs, and mock interview guidance.",
        channelUrl: "https://www.youtube.com/@gpa-placementpreparation",
        thumbnailUrl: "/images/course-placement.webp",
        sharedBy: { name: "GPA Placement Cell", initial: "P", avatarBg: "bg-blue-600" },
    },
    {
        id: "fv_4",
        type: "VIDEO",
        category: "Banking Exams",
        badge: "BANKING",
        title: "Banking Exams — SBI PO, IBPS & Speed Maths",
        tagline: "Official YouTube • @gpa-banking",
        description: "High-speed calculation tricks, data interpretation sets, and reasoning puzzles for SBI, IBPS & RRB.",
        channelUrl: "https://www.youtube.com/@gpa-banking",
        thumbnailUrl: "/images/course-banking.webp",
        sharedBy: { name: "GPA Banking Wing", initial: "B", avatarBg: "bg-[#991b1b]" },
    },
    {
        id: "fv_5",
        type: "VIDEO",
        category: "Defence Exams",
        badge: "DEFENCE",
        title: "Defence Exams — NDA, CDS, AFCAT & SSB Guidance",
        tagline: "Official YouTube • @gpa-defence",
        description: "Complete defence exam mathematics, GAT, military aptitude, and SSB interview preparation.",
        channelUrl: "https://www.youtube.com/@gpa-defence",
        thumbnailUrl: "/images/course-defence.webp",
        sharedBy: { name: "GPA Defence Wing", initial: "D", avatarBg: "bg-emerald-600" },
    },
];
export function getFeaturedVideos() {
    return readJSON(FEATURED_VIDEOS_KEY) ?? defaultFeaturedVideos;
}
export function setFeaturedVideos(videos) {
    writeJSON(FEATURED_VIDEOS_KEY, videos);
    if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("gpa-content-updated"));
    }
    return videos;
}
