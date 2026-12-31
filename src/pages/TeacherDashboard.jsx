"use client";
import BrandName from "@/components/BrandName";
import { useState, useEffect } from "react";
import Link from "next/link";
import { getInitials } from "@/utils/initials";
import DashboardTabs from "@/components/DashboardTabs";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { fetchMockTests, fetchTeacherVideos, publishTeacherTest, fetchTestForEdit, updateTeacherTest, publishTeacherVideo, fetchMyCourses, fetchTeacherSubmissions, toggleMockTestResults, fetchMockTestParticipants, broadcastNotification, fetchExamSettingsApi, fetchQuestionBankApi, saveToQuestionBankApi, deleteQuestionBankItemApi } from "@/api/apiClient";
import TeacherCourses from "@/components/TeacherCourses";
import FormattedText from "@/components/FormattedText";
import FormattedTextarea from "@/components/FormattedTextarea";
import { HIGHEST_MAX_WARNINGS, violationLabel, warningLimit } from "@/utils/examViolations";
import { plainText } from "@/utils/questionFormat";
import { openForEdit, questionsToSend, toPaperQuestion, toTimeField } from "@/utils/testEdit";
import { parseQuestionSheet, downloadQuestionSheet, formatTestTime } from "@/utils/questionSheet";
import { LayoutDashboard, PlusCircle, Award, Users, Video, Trash2, ChevronRight, CheckCircle2, Upload, Eye, Plus, FileText, ArrowRight, ShieldAlert, Edit3, X, User, Download, FileSpreadsheet, Calendar, Lock, Unlock, Shuffle, AlertTriangle, Clock, BookOpen, Image as ImageIcon, Search } from "lucide-react";
const TABS = [
    { id: "overview", label: "Overview", icon: <LayoutDashboard size={15}/> },
    { id: "courses", label: "My Courses", icon: <BookOpen size={15}/> },
    { id: "builder", label: "Build Exam Paper", icon: <PlusCircle size={15}/> },
    { id: "question-bank", label: "Question Bank", icon: <BookOpen size={15}/> },
    { id: "tests", label: "My Tests", icon: <Award size={15}/> },
    { id: "students", label: "Students", icon: <Users size={15}/> },
    { id: "videos", label: "Assign Video", icon: <Video size={15}/> },
];
const STREAMS = ["UPSC CSAT", "Placement Preparation", "Defence Exams", "Banking Exams"];
const SECTIONS = ["Quantitative Aptitude", "Reasoning Ability", "Data Interpretation", "English Language", "Technical Language"];
const BATCHES = ["All students", "UPSC CSAT", "Placement Preparation", "Defence Exams", "Banking Exams"];
const SUBJECTS = [
    "Quantitative Aptitude",
    "Reasoning Ability",
    "Data Interpretation",
    "English Language",
    "Technical Language",
];
const blankQuestion = () => ({
    uid: `q_${Date.now()}_${Math.random()}`,
    section: SECTIONS[0],
    text: "",
    optionA: "", optionB: "", optionC: "", optionD: "",
    correct: 0,
    marks: 1,
    negativeMarks: 0.25,
    explanation: "",
    textHi: "",
    optionAHi: "", optionBHi: "", optionCHi: "", optionDHi: "",
    explanationHi: "",
    imageUrl: "",
});
/** The list, plus the current value when an older test uses one that is not in it. */
const withCurrent = (list, value) => (!value || list.includes(value) ? list : [value, ...list]);

/** Picks the course that new material belongs to. */
function CourseSelect({ id, courses, value, onChange }) {
    return (<div>
      <label htmlFor={id} className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Who can open it</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition">
        <option value="">Free for all students</option>
        {value && !courses.some((c) => c.id === value) && <option value={value}>Only students of its current course</option>}
        {courses.map((c) => <option key={c.id} value={c.id}>Only students of: {c.title}</option>)}
      </select>
    </div>);
}

export default function TeacherDashboard() {
    const { user } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const queryTab = searchParams?.get("tab");
    const [tab, setTab] = useState("overview");

    useEffect(() => {
        if (queryTab && ["overview", "courses", "builder", "question-bank", "tests", "students", "videos"].includes(queryTab)) {
            setTab(queryTab);
        } else if (typeof window !== "undefined") {
            const hash = window.location.hash;
            if (hash === "#assign-video" || hash === "#videos") setTab("videos");
            else if (hash === "#create-test" || hash === "#builder") setTab("builder");
            else if (hash === "#student-results" || hash === "#students") setTab("students");
        }
    }, [queryTab]);

    const handleTabChange = (nextTab) => {
        setTab(nextTab);
        if (router) {
            router.push(nextTab === "overview" ? "/dashboard/teacher" : `/dashboard/teacher?tab=${nextTab}`);
        }
    };
    const [tests, setTests] = useState([]);
    const [videos, setVideos] = useState([]);
    const [myCourses, setMyCourses] = useState([]);
    const [testCourseId, setTestCourseId] = useState("");
    const [videoCourseId, setVideoCourseId] = useState("");
    const [videoError, setVideoError] = useState("");
    const [submissions, setSubmissions] = useState([]);
    // ── Paper Builder state ──
    const [step, setStep] = useState(1);
    const [testTitle, setTestTitle] = useState("");
    const [testStream, setTestStream] = useState(STREAMS[0]);
    const [testSubject, setTestSubject] = useState(SUBJECTS[0]);
    const [testDuration, setTestDuration] = useState("120");
    const [testBatch, setTestBatch] = useState(BATCHES[0]);
    const [testSummary, setTestSummary] = useState("");
    const [passingPct, setPassingPct] = useState("35");
    const [questions, setQuestions] = useState([]);
    const [editingQ, setEditingQ] = useState(null);
    const [publishSuccess, setPublishSuccess] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [publishError, setPublishError] = useState("");
    // The published test that is open in the builder, or null while a new paper is being made
    const [editing, setEditing] = useState(null);
    const [openingTestId, setOpeningTestId] = useState(null);
    const [savedNote, setSavedNote] = useState("");

    // ── Advanced Exam / Quiz Config (CampX & Client Specifications) ──
    const [testStartTime, setTestStartTime] = useState("");
    const [testEndTime, setTestEndTime] = useState("");
    const [maxAttempts, setMaxAttempts] = useState("1");
    const [enableDurationLimit, setEnableDurationLimit] = useState(true);
    const [isProctored, setIsProctored] = useState(true);
    const [maxWarnings, setMaxWarnings] = useState(String(warningLimit()));
    const [shuffleQuestions, setShuffleQuestions] = useState(false);
    const [shuffleOptions, setShuffleOptions] = useState(false);
    const [practiceQuiz, setPracticeQuiz] = useState(false);
    const [holdResults, setHoldResults] = useState(true);
    const [studentsCanViewMarks, setStudentsCanViewMarks] = useState(true);

    // ── Student Attempts & Proctoring Roster State ──
    const [selectedTestFilter, setSelectedTestFilter] = useState("all");
    const [selectedCandidateAttempt, setSelectedCandidateAttempt] = useState(null);
    const [releasingResults, setReleasingResults] = useState(false);
    const [teacherCanReleaseResults, setTeacherCanReleaseResults] = useState(false);
    const [questionBank, setQuestionBank] = useState([]);
    const [qbSearch, setQbSearch] = useState("");
    const [qbSectionFilter, setQbSectionFilter] = useState("All");
    const [openedBankId, setOpenedBankId] = useState(null);
    const [insideBankSearch, setInsideBankSearch] = useState("");
    const [testSearchQuery, setTestSearchQuery] = useState("");

    // ── Video form state ──
    const [videoTitle, setVideoTitle] = useState("");
    const [videoUrl, setVideoUrl] = useState("");
    const [videoBatch, setVideoBatch] = useState(BATCHES[0]);
    const [videoSuccess, setVideoSuccess] = useState(false);
    useEffect(() => {
        async function loadTeacherData() {
            const [t, v, s, cfg, qb] = await Promise.all([
                fetchMockTests(),
                fetchTeacherVideos(),
                fetchTeacherSubmissions(),
                fetchExamSettingsApi(),
                fetchQuestionBankApi(),
            ]);
            setTests(t);
            setVideos(v);
            setSubmissions(s);
            setTeacherCanReleaseResults(Boolean(cfg?.teacherCanReleaseResults));
            setQuestionBank(Array.isArray(qb) ? qb : []);
        }
        loadTeacherData();
    }, []);
    // Loaded again on each tab, so a course made a moment ago can be picked
    useEffect(() => {
        if (tab !== "builder" && tab !== "videos") return;
        fetchMyCourses().then(setMyCourses, (err) => console.error("Could not load your courses:", err));
    }, [tab]);
    const totalMarks = questions.reduce((s, q) => s + q.marks, 0);
    // ── Publish test ──
    const handlePublish = async () => {
        if (!testTitle || questions.length === 0 || publishing)
            return;
        const sectionMap = {};
        questions.forEach((q) => { sectionMap[q.section] = (sectionMap[q.section] ?? 0) + 1; });
        const sections = Object.entries(sectionMap).map(([name, count]) => ({
            id: `sec_${name.replace(/\s+/g, "_").toLowerCase()}`,
            name,
            questionsCount: count,
        }));
        const finalQuestions = questions.map((q, i) => ({ id: i + 1, ...toPaperQuestion(q) }));
        const durationMinutes = Math.max(1, parseInt(testDuration, 10) || 60);
        const passingPercentage = Math.min(100, Math.max(0, parseInt(passingPct, 10) || 0));
        const newTest = {
            id: `test_${Date.now()}`,
            title: testTitle,
            stream: testStream,
            subject: testSubject,
            duration: durationMinutes,
            totalMarks,
            totalQuestions: questions.length,
            summary: testSummary || `${questions.length}-question ${testStream} (${testSubject}) exam paper. ${durationMinutes}-minute timed test.`,
            instructions: [
                "Read all questions carefully before answering.",
                `Each question carries ${questions[0]?.marks ?? 1} mark(s). Negative marking of ${questions[0]?.negativeMarks ?? 0.25} marks for wrong answers.`,
                `Passing marks: ${Math.ceil(totalMarks * passingPercentage / 100)} / ${totalMarks} (${passingPercentage}%)`,
                isProctored ? "CBT Full-screen Proctored Exam: Window takeovers, tab switches and long absences are recorded." : "Standard exam room.",
                ...(isProctored ? [`The exam is submitted automatically at warning ${maxWarnings}.`] : []),
            ],
            sections,
            questions: finalQuestions,
            batch: testBatch,
            courseId: testCourseId || null,
            startTime: testStartTime || null,
            endTime: testEndTime || null,
            maxAttempts: parseInt(maxAttempts) || 1,
            proctored: isProctored,
            maxWarnings: Number(maxWarnings),
            shuffleQuestions,
            shuffleOptions,
            practiceQuiz,
            holdResults,
            resultsReleased: !holdResults,
            studentsCanViewMarks,
            submissions: 0,
            avgScore: "Pending",
            violationsDetected: 0,
            publishedAt: new Date().toISOString(),
        };
        if (editing) {
            await saveEditedTest(newTest);
            return;
        }
        setPublishing(true);
        setPublishError("");
        let saved;
        try {
            saved = await publishTeacherTest(newTest);
        } catch (err) {
            setPublishError(err.message);
            return;
        } finally {
            setPublishing(false);
        }
        setTests((prev) => [saved, ...prev.filter((t) => t.id !== saved.id)]);
        savePaperToBank(questions);
        // Enterprise notification broadcast for newly released test paper
        try {
            await broadcastNotification({
                title: `New Test Paper Released: ${saved.title}`,
                message: `Faculty ${user?.name || "Teacher"} has published a new ${newTest.duration || 120}-min exam. Begin your attempt now!`,
                category: "exams",
                targetAudience: "students",
                priority: "high",
                actionUrl: `/mock-tests/${saved.id}/take`,
                courseId: saved.courseId,
                senderName: user?.name || "Faculty Member",
                senderRole: "teacher",
            });
        } catch (err) {
            console.warn("Notification broadcast failed:", err);
        }
        setPublishSuccess(true);
        clearPaper();
        setTimeout(() => setPublishSuccess(false), 6000);
    };

    const clearPaper = () => {
        setStep(1);
        setTestTitle("");
        setTestSummary("");
        setTestSubject(SUBJECTS[0]);
        setTestDuration("120");
        setTestStartTime("");
        setTestEndTime("");
        setTestBatch(BATCHES[0]);
        setTestCourseId("");
        setQuestions([]);
        setEditingQ(null);
        setPublishError("");
    };

    // ── Edit a published test ──
    const closeEdit = () => {
        clearPaper();
        // The edited test's own rules must not carry over to the next new paper
        setTestStream(STREAMS[0]);
        setPassingPct("35");
        setMaxAttempts("1");
        setIsProctored(true);
        setMaxWarnings(String(warningLimit()));
        setShuffleQuestions(false);
        setShuffleOptions(false);
        setHoldResults(true);
        setEditing(null);
    };

    const handleEditTest = async (testId) => {
        if (openingTestId) return;
        if (questions.length > 0 && !window.confirm("The paper that is open in the builder has not been saved. Close it and edit this test?")) return;
        setOpeningTestId(testId);
        let test;
        try {
            test = await fetchTestForEdit(testId);
        } catch (err) {
            alert(err.message);
            return;
        } finally {
            setOpeningTestId(null);
        }
        const form = openForEdit(test);
        clearPaper();
        setPublishSuccess(false);
        setSavedNote("");
        setTestTitle(test.title);
        setTestStream(test.stream || test.subject);
        setTestSubject(test.subject);
        setTestDuration(String(test.duration || 120));
        setTestBatch(test.batch || BATCHES[0]);
        setTestSummary(form.summary);
        setPassingPct(form.passingPct);
        setTestCourseId(test.courseId || "");
        setTestStartTime(toTimeField(test.startTime));
        setTestEndTime(toTimeField(test.endTime));
        setMaxAttempts(String(test.maxAttempts || 999));
        setIsProctored(test.proctored !== false);
        setMaxWarnings(String(test.maxWarnings || warningLimit()));
        setShuffleQuestions(Boolean(test.shuffleQuestions));
        setShuffleOptions(Boolean(test.shuffleOptions));
        setHoldResults(test.resultsReleased !== true);
        setQuestions(form.questions);
        setEditing(form.editing);
        handleTabChange("builder");
    };

    const saveEditedTest = async (paper) => {
        setPublishing(true);
        setPublishError("");
        let saved;
        try {
            saved = await updateTeacherTest(editing.id, {
                baseEditedAt: editing.editedAt,
                title: paper.title,
                stream: paper.stream,
                subject: paper.subject,
                batch: paper.batch,
                duration: paper.duration,
                summary: paper.summary,
                instructions: editing.keepInstructions ? undefined : paper.instructions,
                courseId: paper.courseId,
                startTime: paper.startTime,
                endTime: paper.endTime,
                maxAttempts: paper.maxAttempts,
                proctored: paper.proctored,
                maxWarnings: paper.maxWarnings,
                shuffleQuestions: paper.shuffleQuestions,
                shuffleOptions: paper.shuffleOptions,
                questions: questionsToSend(questions, editing.sources),
            });
        } catch (err) {
            setPublishError(err.message);
            return;
        } finally {
            setPublishing(false);
        }
        savePaperToBank(questions);
        const { regraded, ...test } = saved;
        setTests((prev) => prev.map((t) => (t.id === test.id ? test : t)));
        setSavedNote(`Changes to "${test.title}" are saved.${regraded ? ` Marks were updated for ${regraded} submitted ${regraded === 1 ? "attempt" : "attempts"}.` : ""}`);
        closeEdit();
        handleTabChange("tests");
        if (regraded) setSubmissions(await fetchTeacherSubmissions());
    };

    // ── Excel & XML Bulk Question Import / Export (CampX Format) ──
    const handleFileImport = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const isXml = file.name.toLowerCase().endsWith(".xml");

        if (isXml) {
            const reader = new FileReader();
            reader.onload = (evt) => {
                try {
                    const xmlText = evt.target.result;
                    const parser = new DOMParser();
                    const xmlDoc = parser.parseFromString(xmlText, "text/xml");
                    const qNodes = xmlDoc.querySelectorAll("question, Question, item, Item");

                    if (!qNodes.length) {
                        alert("No <question> items found in the XML file.");
                        return;
                    }

                    const imported = Array.from(qNodes).map((node, idx) => {
                        const getVal = (tags) => {
                            for (const tag of tags) {
                                const el = node.querySelector(tag);
                                if (el && el.textContent) return el.textContent.trim();
                            }
                            return "";
                        };

                        const text = getVal(["text", "questionText", "title", "prompt"]) || `Question ${idx + 1}`;
                        const optA = getVal(["optionA", "option_1", "opt1", "choiceA"]) || "Option A";
                        const optB = getVal(["optionB", "option_2", "opt2", "choiceB"]) || "Option B";
                        const optC = getVal(["optionC", "option_3", "opt3", "choiceC"]) || "Option C";
                        const optD = getVal(["optionD", "option_4", "opt4", "choiceD"]) || "Option D";
                        const correctVal = getVal(["correct", "correctAnswer", "answer", "key"]).toUpperCase();
                        let correctIdx = 0;
                        if (correctVal === "B" || correctVal === "1") correctIdx = 1;
                        else if (correctVal === "C" || correctVal === "2") correctIdx = 2;
                        else if (correctVal === "D" || correctVal === "3") correctIdx = 3;

                        return {
                            uid: `q_xml_${Date.now()}_${idx}`,
                            section: getVal(["section", "unit", "topic"]) || testSubject || SECTIONS[0],
                            text,
                            optionA: optA,
                            optionB: optB,
                            optionC: optC,
                            optionD: optD,
                            correct: correctIdx,
                            marks: Number(getVal(["marks", "maxMarks"])) || 1,
                            negativeMarks: Number(getVal(["negativeMarks"])) || 0.25,
                            explanation: getVal(["explanation", "solution", "description"]) || "",
                            textHi: "", optionAHi: "", optionBHi: "", optionCHi: "", optionDHi: "", explanationHi: ""
                        };
                    });

                    setQuestions((prev) => [...prev, ...imported]);
                    saveToQuestionBankApi({ questions: imported, stream: testStream, subject: testSubject, source: "xml_import" })
                        .then(() => fetchQuestionBankApi().then((qb) => setQuestionBank(Array.isArray(qb) ? qb : [])))
                        .catch(() => {});
                    alert(`✅ Imported ${imported.length} questions from XML and saved permanently to Question Bank!`);
                } catch (err) {
                    console.error("XML import error:", err);
                    alert("Failed to parse XML file. Please verify XML formatting.");
                }
            };
            reader.readAsText(file);
            e.target.value = "";
            return;
        }

        e.target.value = "";
        importExcel(file);
    };

    const importExcel = async (file) => {
        let sheet;
        try {
            sheet = parseQuestionSheet(await file.arrayBuffer(), testSubject || SECTIONS[0]);
        } catch (err) {
            console.error("Excel import error:", err);
            alert("Failed to parse Excel file. Please ensure it follows the GPA Excel template.");
            return;
        }
        if (!sheet.questions.length) {
            alert("The uploaded Excel sheet contains no question rows.");
            return;
        }

        const bankId = `qb_xl_${Date.now()}`;
        const bankTitle = `${file.name} (${testStream})`;
        const imported = sheet.questions.map((q, idx) => ({ ...q, uid: `q_xl_${Date.now()}_${idx}`, bankId, bankTitle }));
        setQuestions((prev) => [...prev, ...imported]);

        const lines = [`Imported ${imported.length} questions from "${file.name}".`];
        const inHindi = imported.filter((q) => q.textHi).length;
        if (inHindi) lines.push(`${inHindi} of them have Hindi text.`);
        try {
            await saveToQuestionBankApi({ questions: imported, bankId, bankTitle, stream: testStream, subject: testSubject, source: "excel_import" });
            lines.push(`Saved under Question Bank "${bankTitle}".`);
            const qb = await fetchQuestionBankApi();
            setQuestionBank(Array.isArray(qb) ? qb : []);
        } catch (err) {
            console.error("Question bank save failed:", err);
            lines.push(`They were NOT saved to the Question Bank: ${err.message}`);
        }
        const { startTime, endTime, duration } = sheet.settings;
        if (startTime) setTestStartTime(startTime);
        if (endTime) setTestEndTime(endTime);
        if (duration) setTestDuration(duration);
        const filled = [
            startTime && `Start: ${formatTestTime(startTime)}`,
            endTime && `End: ${formatTestTime(endTime)}`,
            duration && `Duration: ${duration} minutes`,
        ].filter(Boolean);
        if (filled.length) lines.push(`Filled in Test Config (India time):\n${filled.join("\n")}`);
        if (sheet.unreadable.length) lines.push(`Could not understand ${sheet.unreadable.join(", ")}. Write times like 25-12-2026 10:30 AM and duration like 90, or set them in Test Config.`);
        if (sheet.unusedTimeColumns.length) lines.push(`Time columns that were not imported: ${sheet.unusedTimeColumns.join(", ")}. For the test's own times, name the columns TEST_START_TIME, TEST_END_TIME and TEST_DURATION_MINUTES.`);
        const opens = startTime || testStartTime;
        const closes = endTime || testEndTime;
        if (filled.length && opens && closes && closes <= opens) lines.push("The end time is not after the start time. Please correct it in Test Config.");
        if (sheet.rowsWithoutAnswer.length) {
            lines.push(`Correct answer not found, so A was marked. Please check Excel row ${sheet.rowsWithoutAnswer.slice(0, 10).join(", ")}${sheet.rowsWithoutAnswer.length > 10 ? " and more" : ""}.`);
        }
        if (sheet.timeCells.length) {
            const shown = sheet.timeCells.slice(0, 5).map((c) => `row ${c.rowNumber}: ${c.value}`).join(", ");
            lines.push(`Excel stored these as a time or date, please check them: ${shown}${sheet.timeCells.length > 5 ? " and more" : ""}.`);
        }
        alert(lines.join("\n\n"));
    };

    const handleExcelExport = () => {
        if (!questions.length) {
            alert("No questions to export. Please add or import questions first.");
            return;
        }
        downloadQuestionSheet(questions, testSubject, { startTime: testStartTime, endTime: testEndTime, duration: testDuration }, `${testTitle ? testTitle.replace(/\s+/g, "_") : "gpa_exam_questions"}.xlsx`);
    };

    const handleToggleResults = async (testId, currentReleased) => {
        if (!teacherCanReleaseResults) {
            alert("Admin approval required: Faculty result release permission is currently disabled by Admin.");
            return;
        }
        setReleasingResults(true);
        try {
            const nextReleased = !currentReleased;
            const res = await toggleMockTestResults(testId, nextReleased);
            if (res.success) {
                setTests(prev => prev.map(t => t.id === testId ? { ...t, resultsReleased: nextReleased, holdResults: !nextReleased } : t));
                alert(nextReleased ? "Results successfully released to candidates." : "Results held and hidden from candidates until released.");
            } else if (res.message) {
                alert(res.message);
            }
        } finally {
            setReleasingResults(false);
        }
    };
    // ── Add / save question ──
    // One bank per teacher and stream, so typed questions do not each open a bank of their own
    const saveToMyBank = async (list) => {
        const saved = await saveToQuestionBankApi({
            questions: list.map(({ bankItemId, ...q }) => (bankItemId ? { ...q, id: bankItemId } : q)),
            bankId: `qb_manual_${user?.id || "faculty"}_${testStream}`,
            bankTitle: `Manual Questions (${testStream})`,
            stream: testStream,
            subject: testSubject,
            source: "manual",
        });
        const qb = await fetchQuestionBankApi();
        setQuestionBank(Array.isArray(qb) ? qb : []);
        return saved;
    };
    const saveQuestion = async (q) => {
        if (!q.text || !q.optionA || !q.optionB || !q.optionC || !q.optionD)
            return;
        const putInPaper = (question) => setQuestions((prev) => (prev.some((p) => p.uid === question.uid)
            ? prev.map((p) => (p.uid === question.uid ? question : p))
            : [...prev, question]));
        putInPaper(q);
        try {
            const [item] = await saveToMyBank([q]);
            // Remembered, so correcting this question updates its bank copy instead of adding another
            putInPaper({ ...q, bankItemId: item?.id });
        } catch (err) {
            console.error("Question bank save failed:", err);
            alert(`The question is in this paper, but it was NOT saved to the Question Bank: ${err.message}\n\nThe form is still open, so you can try again.`);
            return;
        }
        setEditingQ(null);
    };
    /** Puts the questions of a saved test in the bank, except those already there. */
    const savePaperToBank = async (paper) => {
        const sameQuestion = (q) => JSON.stringify([q.text, q.optionA, q.optionB, q.optionC, q.optionD].map((v) => String(v ?? "").trim().toLowerCase()));
        try {
            const inBank = new Set((await fetchQuestionBankApi()).map(sameQuestion));
            const missing = paper.filter((q) => q.text?.trim() && !inBank.has(sameQuestion(q)));
            if (missing.length) await saveToMyBank(missing);
        } catch (err) {
            console.error("Question bank save failed:", err);
            alert(`The test is saved, but its questions were NOT saved to the Question Bank: ${err.message}`);
        }
    };
    // ── Assign video ──
    const handleAssignVideo = async (e) => {
        e.preventDefault();
        if (!videoTitle || !videoUrl)
            return;
        setVideoError("");
        let v;
        try {
            v = await publishTeacherVideo({ title: videoTitle, youtubeUrl: videoUrl, batch: videoBatch, courseId: videoCourseId || null });
        } catch (err) {
            setVideoError(err.message);
            return;
        }
        setVideos((prev) => [v, ...prev]);
        // Enterprise notification broadcast for newly released class / lecture
        try {
            await broadcastNotification({
                title: `New Class Released: ${v.title}`,
                message: `Faculty ${user?.name || "Teacher"} has uploaded a new lecture for ${v.batch || "all batches"}. Watch now to strengthen your concepts.`,
                category: "classes",
                targetAudience: "students",
                priority: "normal",
                actionUrl: v.courseId ? `/courses/${v.courseId}/learn` : "/study-materials",
                courseId: v.courseId,
                senderName: user?.name || "Faculty Member",
                senderRole: "teacher",
            });
        } catch (err) {
            console.warn("Notification broadcast failed:", err);
        }
        setVideoTitle("");
        setVideoUrl("");
        setVideoSuccess(true);
        setTimeout(() => setVideoSuccess(false), 4000);
    };
    const totalSubmissions = tests.reduce((s, t) => s + (Number(t.submissions) || 0), 0);
    const totalViolations = tests.reduce((s, t) => s + (Number(t.violationsDetected) || 0), 0);
    return (<div className="max-w-6xl mx-auto pb-14 space-y-0">
      {/* Tab Nav */}
      <DashboardTabs label="Faculty sections" tone="emerald" tabs={TABS} active={tab} onChange={handleTabChange} />

      {/* ════════ OVERVIEW ════════ */}
      {tab === "overview" && (<div className="space-y-6">
          {/* Header Banner */}
          <div className="rounded-2xl bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-900 text-white p-6 md:p-8 relative overflow-hidden border border-slate-800 shadow-lg">
            <div className="absolute inset-0 bg-grid-subtle opacity-20 pointer-events-none"/>
            <div className="absolute top-0 right-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl -translate-y-1/4 translate-x-1/4 pointer-events-none"/>
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 relative z-10">
              <div className="w-14 h-14 rounded-2xl overflow-hidden bg-gradient-to-br from-emerald-600 to-slate-800 flex items-center justify-center font-black text-xl shadow-lg border-2 border-white/20 shrink-0">
                {user?.avatar
                ? <img src={user.avatar} alt="avatar" className="w-full h-full object-cover"/>
                : getInitials(user?.name, "TC")}
              </div>
              <div className="min-w-0 grow basis-40">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Faculty Portal</p>
                <h1 className="text-xl md:text-2xl font-black text-white">{user?.name || "Faculty Member"}</h1>
                <p className="text-xs text-slate-400 mt-0.5"><BrandName /> — Instructor</p>
              </div>
              <Link href="/dashboard/teacher/profile" className="sm:ml-auto shrink-0 whitespace-nowrap flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition border border-white/20">
                <User size={13}/> My Profile
              </Link>
            </div>
            <div className="mt-6 flex flex-wrap gap-3 relative z-10">
              <button onClick={() => handleTabChange("builder")} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-lg shadow-slate-900/15">
                <PlusCircle size={13}/> Build Exam Paper
              </button>
              <button onClick={() => handleTabChange("videos")} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold transition border border-white/20">
                <Video size={13}/> Assign Video Lecture
              </button>
            </div>
          </div>

          {/* KPI */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
                { label: "Total Tests Published", value: tests.length, sub: "Active on platform", icon: <Award size={16} className="text-emerald-500"/> },
                { label: "Videos Assigned", value: videos.length, sub: "YouTube lectures", icon: <Video size={16} className="text-blue-500"/> },
                { label: "Total Submissions", value: totalSubmissions, sub: "Test attempts received", icon: <Users size={16} className="text-purple-500"/> },
                { label: "Violations Flagged", value: totalViolations, sub: "Tab-switch alerts", icon: <ShieldAlert size={16} className="text-red-500"/> },
            ].map((s, i) => (<div key={i} className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 shadow-xs hover:shadow-md transition-all`}>
                <div className="flex items-start justify-between gap-2 mb-2"><span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">{s.label}</span><span className="shrink-0">{s.icon}</span></div>
                <div className="text-2xl font-mono font-black text-slate-900 dark:text-white">{s.value}</div>
                <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-0.5">{s.sub}</div>
              </div>))}
          </div>

          {/* Recent Tests */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-black text-slate-900 dark:text-white">Recent Published Tests</h2>
              <button onClick={() => handleTabChange("tests")} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1">All Tests <ChevronRight size={13}/></button>
            </div>
            <div className="space-y-2">
              {tests.slice(0, 3).map((t) => (<div key={t.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 flex items-center justify-center shrink-0"><FileText size={16} className="text-emerald-600 dark:text-emerald-400"/></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{t.title}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{[`${t.totalQuestions} Qs`, `${t.duration}m`, t.batch].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-slate-900 dark:text-white">{t.submissions || 0}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">submissions</div>
                  </div>
                </div>))}
              {tests.length === 0 && (<div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center">
                  <FileText size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2"/>
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400">No tests published yet</p>
                  <button onClick={() => handleTabChange("builder")} className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition">
                    <PlusCircle size={12}/> Build First Exam
                  </button>
                </div>)}
            </div>
          </div>
        </div>)}

      {/* ════════ PAPER BUILDER ════════ */}
      {tab === "courses" && <TeacherCourses />}

      {tab === "builder" && (<div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">{editing ? "Edit Published Test" : "Exam Paper Builder"}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{editing ? "Students see the changes after you save them in step 3" : "Create MCQ exam papers and publish for students"}</p>
            </div>
          </div>

          {editing && (<div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-500/20 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="text-sm font-bold text-blue-900 dark:text-blue-200 break-words">Editing: {editing.title}</p>
                {editing.locked && <p className="text-xs text-blue-800 dark:text-blue-300 mt-0.5">Students have already taken this test, so questions cannot be added or removed. You can correct the text, options, answer and marks, and submitted attempts will be marked again.</p>}
              </div>
              <button type="button" onClick={() => { closeEdit(); handleTabChange("tests"); }} disabled={publishing} className="px-3.5 py-2 rounded-xl border border-blue-300 dark:border-blue-500/40 text-blue-800 dark:text-blue-200 text-xs font-bold hover:bg-blue-100 dark:hover:bg-blue-500/20 disabled:opacity-60 transition">
                Cancel editing
              </button>
            </div>)}

          {publishSuccess && (<div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center gap-3">
              <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0"/>
              <div>
                <p className="text-sm font-bold text-emerald-800 dark:text-emerald-300">Exam paper published successfully!</p>
                <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5">Students can now attempt it from their dashboard.</p>
              </div>
            </div>)}

          {/* Step indicator */}
          <div className="flex flex-wrap items-center gap-2">
            {[
                { n: 1, label: "Test Config" },
                { n: 2, label: "Add Questions" },
                { n: 3, label: editing ? "Preview & Save" : "Preview & Publish" },
            ].map((s, i) => (<div key={s.n} className="flex items-center gap-2">
                <button onClick={() => { if (step > s.n || (s.n === 2 && testTitle))
                setStep(s.n); }} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition ${step === s.n ? "bg-emerald-600 text-white" : step > s.n ? "bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"}`}>
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[11px] font-black ${step === s.n ? "bg-white text-emerald-700" : step > s.n ? "bg-emerald-600 text-white" : "bg-slate-300 dark:bg-slate-600 text-slate-700 dark:text-white"}`}>{s.n}</span>
                  {s.label}
                </button>
                {i < 2 && <ChevronRight size={14} className="hidden sm:block text-slate-300 dark:text-slate-600 shrink-0"/>}
              </div>))}
          </div>

          {/* ── STEP 1: Test Config ── */}
          {step === 1 && (<div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-5">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">Step 1 — Test Configuration</h3>

              <div>
                <label htmlFor="teacher-dashboard-field-1" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Test Title *</label>
                <input id="teacher-dashboard-field-1" value={testTitle} onChange={(e) => setTestTitle(e.target.value)} placeholder="e.g. SBI PO Prelims Mock Test 01 — 2026" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 dark:focus:bg-slate-900 transition"/>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="teacher-dashboard-field-2" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Stream *</label>
                  <select id="teacher-dashboard-field-2" value={testStream} onChange={(e) => setTestStream(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition">
                    {withCurrent(STREAMS, testStream).map((st) => <option key={st} value={st}>{st}</option>)}
                  </select>
                </div>
                <div>
                  <label htmlFor="teacher-dashboard-field-3" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Subject *</label>
                  <select id="teacher-dashboard-field-3" value={testSubject} onChange={(e) => setTestSubject(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition">
                    {withCurrent(SUBJECTS, testSubject).map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="teacher-dashboard-field-4" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Duration (minutes — Flexible) *</label>
                  <input id="teacher-dashboard-field-4"
                    type="number"
                    min="1"
                    max="360"
                    value={testDuration}
                    onChange={(e) => setTestDuration(e.target.value)}
                    placeholder="e.g. 60, 90, 120"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"
                  />
                </div>
                <div>
                  <label htmlFor="teacher-dashboard-field-5" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Assign to Batch *</label>
                  <select id="teacher-dashboard-field-5" value={testBatch} onChange={(e) => setTestBatch(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition">
                    {withCurrent(BATCHES, testBatch).map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <CourseSelect id="test-course" courses={myCourses} value={testCourseId} onChange={setTestCourseId} />
                <div>
                  <label htmlFor="teacher-dashboard-field-6" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Passing Percentage (% — Flexible)</label>
                  <input id="teacher-dashboard-field-6"
                    type="number"
                    min="0"
                    max="100"
                    value={passingPct}
                    onChange={(e) => setPassingPct(e.target.value)}
                    placeholder="e.g. 33, 35, 40"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"
                  />
                </div>
              </div>

              {/* Schedule & Attempts (CampX Feature) */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <label htmlFor="teacher-dashboard-field-7" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Calendar size={13} className="text-emerald-500" /> Start Time (Available From)
                  </label>
                  <input id="teacher-dashboard-field-7"
                    type="datetime-local"
                    value={testStartTime}
                    onChange={(e) => setTestStartTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"
                  />
                </div>
                <div>
                  <label htmlFor="teacher-dashboard-field-8" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Calendar size={13} className="text-rose-500" /> End Time (Deadline)
                  </label>
                  <input id="teacher-dashboard-field-8"
                    type="datetime-local"
                    value={testEndTime}
                    onChange={(e) => setTestEndTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"
                  />
                </div>
                <div>
                  <label htmlFor="teacher-dashboard-field-9" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                    <Clock size={13} className="text-blue-500" /> Max Attempts
                  </label>
                  <select id="teacher-dashboard-field-9"
                    value={maxAttempts}
                    onChange={(e) => setMaxAttempts(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"
                  >
                    {!["1", "2", "3", "999"].includes(maxAttempts) && <option value={maxAttempts}>{maxAttempts} Attempts</option>}
                    <option value="1">1 Attempt Only (Official Exam)</option>
                    <option value="2">2 Attempts</option>
                    <option value="3">3 Attempts</option>
                    <option value="999">Unlimited Attempts (Practice)</option>
                  </select>
                </div>
              </div>

              {/* Proctoring, Shuffling & Evaluation Rules (CampX Toggles) */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <p className="text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <ShieldAlert size={14} className="text-emerald-500" /> Proctoring & Integrity Rules
                </p>
                {isProctored && (
                  <div>
                    <label htmlFor="teacher-dashboard-max-warnings" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                      Warnings Allowed (1 to {HIGHEST_MAX_WARNINGS})
                    </label>
                    <input
                      id="teacher-dashboard-max-warnings"
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={HIGHEST_MAX_WARNINGS}
                      value={maxWarnings}
                      onChange={(e) => setMaxWarnings(e.target.value)}
                      onBlur={() => setMaxWarnings((value) => String(Math.min(HIGHEST_MAX_WARNINGS, Math.max(1, parseInt(value, 10) || warningLimit()))))}
                      aria-describedby="teacher-dashboard-max-warnings-help"
                      className="w-full md:w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"
                    />
                    <p id="teacher-dashboard-max-warnings-help" className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      The exam is submitted automatically when a student reaches this many warnings.
                    </p>
                  </div>
                )}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <input
                      type="checkbox"
                      checked={isProctored}
                      onChange={(e) => setIsProctored(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 dark:text-emerald-400 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-white block">Proctored Quiz (Full Screen Lock)</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Enforces full-screen, logs tab takeovers and away durations</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <input
                      type="checkbox"
                      checked={holdResults}
                      disabled={Boolean(editing)}
                      onChange={(e) => setHoldResults(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 dark:text-emerald-400 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-white block">Hold Results Until Released</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">{editing ? "For a published test, release or hold results from the Students tab" : "Keep questions, answers and marks hidden until faculty releases"}</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <input
                      type="checkbox"
                      checked={shuffleQuestions}
                      onChange={(e) => setShuffleQuestions(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 dark:text-emerald-400 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-white block">Shuffle Questions</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Randomize question sequence for each candidate</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <input
                      type="checkbox"
                      checked={shuffleOptions}
                      onChange={(e) => setShuffleOptions(e.target.checked)}
                      className="w-4 h-4 rounded text-emerald-600 dark:text-emerald-400 focus:ring-emerald-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-slate-900 dark:text-white block">Shuffle Options</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">Randomize A/B/C/D choices order per candidate</span>
                    </div>
                  </label>
                </div>
              </div>

              <div>
                <label htmlFor="teacher-dashboard-field-10" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Test Description / Summary</label>
                <textarea id="teacher-dashboard-field-10" value={testSummary} onChange={(e) => setTestSummary(e.target.value)} rows={3} placeholder="Brief description shown to students before the exam..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition resize-none"/>
              </div>

              <button onClick={() => { if (testTitle)
                setStep(2); }} disabled={!testTitle} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition">
                Next: Add Questions <ChevronRight size={15}/>
              </button>
            </div>)}

          {/* ── STEP 2: Question Builder ── */}
          {step === 2 && (<div className="space-y-4">
              {/* Progress bar */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-wrap gap-4 items-center shadow-sm">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{testTitle}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{testSubject} · {testDuration}m · {testBatch}</p>
                </div>
                <div className="flex gap-3">
                  <div className="text-center">
                    <div className="text-lg font-black text-slate-900 dark:text-white">{questions.length}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">Questions</div>
                  </div>
                  <div className="w-px bg-slate-200 dark:bg-slate-700"/>
                  <div className="text-center">
                    <div className="text-lg font-black text-slate-900 dark:text-white">{totalMarks}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Marks</div>
                  </div>
                </div>
              </div>

              {/* Excel & XML Bulk Upload & Management Banner (Client Request Point 7) */}
              <div className="bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-blue-500/10 border border-emerald-500/30 dark:border-emerald-500/20 rounded-2xl p-4 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <FileSpreadsheet size={16} className="text-emerald-600 dark:text-emerald-400" />
                      Excel & XML Bulk Question Import / Export
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Upload .xlsx or .xml file to import questions, options, marks & answer keys instantly. The Excel template also has columns for Hindi and for the test's start time, end time and duration.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <a
                      href="/templates/new_questions_import.xlsx"
                      download="new_questions_import.xlsx"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-xs"
                      title="Download sample Excel (.xlsx) format"
                    >
                      <Download size={13} className="text-emerald-600 dark:text-emerald-400" /> Excel Template
                    </a>

                    <a
                      href="/templates/sample_questions.xml"
                      download="sample_questions.xml"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-xs"
                      title="Download sample XML (.xml) format"
                    >
                      <Download size={13} className="text-blue-600 dark:text-blue-400" /> XML Template
                    </a>

                    <label className={`${editing?.locked ? "hidden" : "inline-flex"} items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition shadow-xs`}>
                      <Upload size={13} /> Import File (.xlsx / .xml)
                      <input
                        type="file"
                        accept=".xlsx, .xls, .xml"
                        onChange={handleFileImport}
                        className="hidden"
                      />
                    </label>

                    {questions.length > 0 && (
                      <button
                        onClick={handleExcelExport}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white transition shadow-xs"
                      >
                        <FileSpreadsheet size={13} /> Export (.xlsx)
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Question form */}
              {editingQ && (<div className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-500/30 p-5 shadow-md space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      {questions.find((q) => q.uid === editingQ.uid) ? "Edit Question" : "Add Question"}
                    </h3>
                    <button onClick={() => setEditingQ(null)} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition"><X size={14}/></button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="teacher-dashboard-field-11" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">Section</label>
                      <select id="teacher-dashboard-field-11" value={editingQ.section} onChange={(e) => setEditingQ({ ...editingQ, section: e.target.value })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition">
                        {withCurrent(SECTIONS, editingQ.section).map((s) => <option key={s}>{s}</option>)}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="teacher-dashboard-field-12" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">+Marks</label>
                        <input id="teacher-dashboard-field-12" type="number" min={1} max={10} value={editingQ.marks} onChange={(e) => setEditingQ({ ...editingQ, marks: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"/>
                      </div>
                      <div>
                        <label htmlFor="teacher-dashboard-field-13" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">−Marks</label>
                        <input id="teacher-dashboard-field-13" type="number" min={0} max={5} step={0.25} value={editingQ.negativeMarks} onChange={(e) => setEditingQ({ ...editingQ, negativeMarks: Number(e.target.value) })} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"/>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">Question Diagram / Image (Optional)</label>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer hover:border-emerald-500 transition">
                        <ImageIcon size={14} className="text-blue-600 dark:text-blue-400" />
                        Upload Diagram / Image
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            if (f.size > 2 * 1024 * 1024) {
                              alert("Diagram image must be under 2 MB.");
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === "string") {
                                setEditingQ((prev) => ({ ...prev, imageUrl: reader.result }));
                              }
                            };
                            reader.readAsDataURL(f);
                          }}
                        />
                      </label>
                      <input aria-label="Or paste diagram image URL"
                        type="text"
                        value={editingQ.imageUrl || ""}
                        onChange={(e) => setEditingQ({ ...editingQ, imageUrl: e.target.value })}
                        placeholder="Or paste diagram image URL..."
                        className="flex-1 min-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500"
                      />
                      {editingQ.imageUrl && (
                        <button
                          type="button"
                          onClick={() => setEditingQ({ ...editingQ, imageUrl: "" })}
                          className="px-2.5 py-2 rounded-xl bg-red-50 text-red-600 text-xs font-bold hover:bg-red-100"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    {editingQ.imageUrl && (
                      <div className="mt-2 p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 max-w-xs">
                        <img src={editingQ.imageUrl} alt="Question Diagram Preview" className="max-h-36 w-auto rounded-lg object-contain mx-auto" />
                      </div>
                    )}
                  </div>

                  <div>
                    <FormattedTextarea id="teacher-dashboard-field-14" label="Question Text *" value={editingQ.text} onChange={(text) => setEditingQ({ ...editingQ, text })} rows={3} placeholder="Type the question here..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition resize-none"/>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {["A", "B", "C", "D"].map((letter, idx) => {
                        const field = `option${letter}`;
                        const isCorrect = editingQ.correct === idx;
                        return (<div key={letter} className={`relative rounded-xl border-2 transition ${isCorrect ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-500/10" : "border-slate-200 dark:border-slate-700"}`}>
                          <button type="button" onClick={() => setEditingQ({ ...editingQ, correct: idx })} className={`absolute top-2 right-2 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-black transition ${isCorrect ? "bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-700 text-slate-500 dark:text-slate-400"}`}>{letter}</button>
                          <input aria-label={`Option ${field}`} value={editingQ[field]} onChange={(e) => setEditingQ({ ...editingQ, [field]: e.target.value })} placeholder={`Option ${letter}...`} className="w-full bg-transparent px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none pr-8"/>
                        </div>);
                    })}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-1">Click the letter button to mark the correct answer</p>

                  <div>
                    <label htmlFor="teacher-dashboard-field-15" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">Explanation (optional)</label>
                    <input id="teacher-dashboard-field-15" value={editingQ.explanation} onChange={(e) => setEditingQ({ ...editingQ, explanation: e.target.value })} placeholder="Solution hint shown after test..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-emerald-500 transition"/>
                  </div>

                  {/* Hindi translation — optional. Leave blank and Hindi-medium students just see the English text. */}
                  <div className="pt-3 border-t border-dashed border-slate-200 dark:border-slate-700 space-y-4">
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-orange-600 dark:text-orange-400 uppercase tracking-wider">
                      हिंदी अनुवाद (Hindi Translation) — Optional
                    </p>

                    <div>
                      <FormattedTextarea id="teacher-dashboard-field-16" label="प्रश्न (Question in Hindi)" value={editingQ.textHi} onChange={(textHi) => setEditingQ({ ...editingQ, textHi })} rows={3} placeholder="यहाँ प्रश्न हिंदी में लिखें..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-orange-500 transition resize-none"/>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      {["A", "B", "C", "D"].map((letter) => {
                        const field = `option${letter}Hi`;
                        return (<div key={letter} className="rounded-xl border border-slate-200 dark:border-slate-700">
                            <input aria-label={`Option ${field}`} value={editingQ[field]} onChange={(e) => setEditingQ({ ...editingQ, [field]: e.target.value })} placeholder={`विकल्प ${letter}...`} className="w-full bg-transparent px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none"/>
                          </div>);
                    })}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 -mt-1">Correct answer stays whichever letter you marked above — fill in all four to enable the Hindi toggle for this question.</p>

                    <div>
                      <label htmlFor="teacher-dashboard-field-17" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1">व्याख्या (Explanation in Hindi, optional)</label>
                      <input id="teacher-dashboard-field-17" value={editingQ.explanationHi} onChange={(e) => setEditingQ({ ...editingQ, explanationHi: e.target.value })} placeholder="हिंदी में समाधान..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-xs text-slate-900 dark:text-white outline-none focus:border-orange-500 transition"/>
                    </div>
                  </div>

                  <div>
                    <button onClick={() => saveQuestion(editingQ)} disabled={!editingQ.text || !editingQ.optionA || !editingQ.optionB || !editingQ.optionC || !editingQ.optionD} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-bold transition">
                      <BookOpen size={14}/> Save to Paper &amp; Permanent Question Bank
                    </button>
                  </div>
                </div>)}

              {/* Add Question button */}
              {!editingQ && !editing?.locked && (<button onClick={() => setEditingQ(blankQuestion())} className="w-full flex items-center justify-center gap-2 py-3.5 rounded-2xl border-2 border-dashed border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-400 text-sm font-bold hover:bg-emerald-50 dark:hover:bg-emerald-500/10 hover:border-emerald-500 transition">
                  <Plus size={16}/> Add Question
                </button>)}

              {/* Questions list */}
              {questions.length > 0 && (<div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">Added Questions ({questions.length})</h3>
                  {questions.map((q, i) => (<div key={q.uid} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-start gap-3 shadow-sm">
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center text-xs font-black shrink-0">{i + 1}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-2"><FormattedText text={q.text} /></p>
                        <div className="flex gap-1.5 mt-1.5">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">{q.section}</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">+{q.marks} / -{q.negativeMarks}</span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-400">Ans: {["A", "B", "C", "D"][q.correct]}</span>
                          {q.textHi.trim() && (q.optionAHi.trim() && q.optionBHi.trim() && q.optionCHi.trim() && q.optionDHi.trim()) && (<span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 dark:bg-orange-500/10 text-orange-700 dark:text-orange-400">हिं Available</span>)}
                        </div>
                      </div>
                      <div className="flex gap-1 shrink-0">
                        <button onClick={() => setEditingQ({ ...q })} className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition"><Edit3 size={12}/></button>
                        {!(editing?.locked && editing.sources[q.uid]) && <button aria-label={`Remove question ${i + 1}`} onClick={() => setQuestions((prev) => prev.filter((p) => p.uid !== q.uid))} className="p-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 hover:bg-red-100 dark:hover:bg-red-500/20 transition"><Trash2 size={12}/></button>}
                      </div>
                    </div>))}
                </div>)}

              {questions.length > 0 && !editingQ && (<button onClick={() => setStep(3)} className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition">
                  {editing ? "Preview & Save" : "Preview & Publish"} <ChevronRight size={15}/>
                </button>)}
            </div>)}

          {/* ── STEP 3: Preview & Publish ── */}
          {step === 3 && (<div className="space-y-4">
              {/* Summary card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">Exam Paper Summary</h3>
                  <button onClick={() => setStep(2)} className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 hover:underline"><Edit3 size={12}/> Edit</button>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "Title", val: testTitle },
                    { label: "Subject", val: testSubject },
                    { label: "Duration", val: `${testDuration} mins` },
                    { label: "Batch", val: testBatch },
                    { label: "Questions", val: questions.length },
                    { label: "Total Marks", val: totalMarks },
                    { label: "Passing Marks", val: `${Math.ceil(totalMarks * parseInt(passingPct) / 100)} (${passingPct}%)` },
                    { label: "Sections", val: [...new Set(questions.map((q) => q.section))].length },
                    { label: "Proctoring", val: isProctored ? "Full-Screen Lock" : "Standard" },
                    ...(isProctored ? [{ label: "Warnings Allowed", val: `Submits at warning ${maxWarnings}` }] : []),
                    { label: "Max Attempts", val: maxAttempts === "999" ? "Unlimited" : `${maxAttempts} Attempt` },
                    { label: "Result Release", val: holdResults ? "Held (Manual Release)" : "Instant Release" },
                    { label: "Question Shuffling", val: shuffleQuestions ? "Enabled" : "Sequential" },
                ].map((s) => (<div key={s.label} className="rounded-xl bg-slate-50 dark:bg-slate-800 p-3">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-0.5">{s.label}</div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">{s.val}</div>
                    </div>))}
                </div>
              </div>

              {/* Question preview */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">Question Preview ({questions.length} questions)</h3>
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                  {questions.map((q, i) => (<div key={q.uid} className="p-4">
                      <div className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-[11px] font-black flex items-center justify-center shrink-0">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-800 dark:text-slate-200"><FormattedText text={q.text} /></p>
                          <div className="grid grid-cols-2 gap-1.5 mt-2">
                            {[q.optionA, q.optionB, q.optionC, q.optionD].map((opt, oi) => (<div key={oi} className={`text-[11px] px-2 py-1 rounded-lg font-medium ${oi === q.correct ? "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-bold" : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-400"}`}>
                                {["A", "B", "C", "D"][oi]}) {opt}
                              </div>))}
                          </div>
                        </div>
                      </div>
                    </div>))}
                </div>
              </div>

              {publishError && <p role="alert" className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-sm font-semibold text-red-700 dark:text-red-300">{publishError} Your questions are still here.</p>}
              <button onClick={handlePublish} disabled={publishing} className="disabled:opacity-60 w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-sm font-bold transition shadow-lg shadow-slate-900/15">
                <Upload size={15}/> {editing ? (publishing ? "Saving..." : "Save Changes to Published Test") : publishing ? "Publishing..." : `Publish Exam Paper to ${myCourses.find((c) => c.id === testCourseId)?.title || testBatch}`}
              </button>
            </div>)}
        </div>)}

      {/* ════════ MY TESTS ════════ */}
      {tab === "tests" && (() => {
        const qT = testSearchQuery.trim().toLowerCase();
        const filteredTestsList = tests.filter((t) => {
          if (!qT) return true;
          const code = (t.testCode || t.id || "").toLowerCase();
          return (
            code.includes(qT) ||
            (t.id || "").toLowerCase().includes(qT) ||
            (t.title || "").toLowerCase().includes(qT) ||
            (t.subject || "").toLowerCase().includes(qT) ||
            (t.createdByName || "").toLowerCase().includes(qT)
          );
        });
        return (<div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Published Tests</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tests.length} active exam papers · Search by unique Test ID or Title</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                <input aria-label="Search by Test ID (GPA-TEST-...) or Title"
                  type="text"
                  value={testSearchQuery}
                  onChange={(e) => setTestSearchQuery(e.target.value)}
                  placeholder="Search by Test ID (GPA-TEST-...) or Title..."
                  className="pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:border-emerald-500 w-64"
                />
              </div>
              <button onClick={() => {
                if (editing) {
                  if (!window.confirm("Close the test you are editing without saving?")) return;
                  closeEdit();
                }
                handleTabChange("builder");
                setStep(1);
              }} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition">
                <PlusCircle size={13}/> New Exam
              </button>
            </div>
          </div>

          {savedNote && (<div role="status" className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center gap-3">
              <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0"/>
              <p className="flex-1 min-w-0 text-sm font-bold text-emerald-800 dark:text-emerald-300 break-words">{savedNote}</p>
              <button type="button" aria-label="Close this message" onClick={() => setSavedNote("")} className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 transition"><X size={14}/></button>
            </div>)}

          {filteredTestsList.length === 0 ? (<div className="rounded-2xl bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center">
              <FileText size={36} className="mx-auto text-slate-300 dark:text-slate-600 mb-3"/>
              <p className="text-sm font-bold text-slate-500 dark:text-slate-400">No matching tests found</p>
            </div>) : (<div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      {["Test ID", "Title", "Action", "Faculty", "Subject", "Duration", "Qs", "Marks", "Submissions", "Avg Score"].map((h) => (<th key={h} className="px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap">{h}</th>))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTestsList.map((t) => (<tr key={t.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition">
                        <td className="px-3 py-3 font-mono font-bold text-blue-700 dark:text-blue-400 whitespace-nowrap">{t.testCode || t.id}</td>
                        <td className="px-3 py-3 font-bold text-slate-900 dark:text-white max-w-[180px] truncate">{t.title}</td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          <button type="button" onClick={() => handleEditTest(t.id)} disabled={openingTestId !== null} aria-label={`Edit ${t.title}`} className="mr-1.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/20 disabled:opacity-60 font-bold transition">
                            {openingTestId === t.id ? "Opening..." : "Edit"} <Edit3 size={10}/>
                          </button>
                          <Link href={`/mock-tests/${t.id}/take`} target="_blank" rel="opener" className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-bold transition whitespace-nowrap">
                            Preview <Eye size={10}/>
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{t.createdByName || "GPA Faculty"}</td>
                        <td className="px-3 py-3 text-slate-500 dark:text-slate-400">{t.subject}</td>
                        <td className="px-3 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">{t.duration}m</td>
                        <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-300">{t.totalQuestions}</td>
                        <td className="px-3 py-3 font-semibold text-slate-700 dark:text-slate-300">{t.totalMarks}</td>
                        <td className="px-3 py-3 font-bold text-emerald-700 dark:text-emerald-400">{t.submissions}</td>
                        <td className="px-3 py-3 font-bold text-slate-700 dark:text-slate-300">{t.avgScore}</td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
            </div>)}
        </div>);
      })()}

      {/* ════════ STUDENTS & PROCTORING ROSTER (CampX Style) ════════ */}
      {tab === "students" && (<div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-slate-900 dark:text-white">Exam Participants & Proctoring Audit</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Live candidate telemetry, takeovers, long absences, and result release controls</p>
            </div>

            <div className="flex w-full sm:w-auto items-center gap-2 flex-wrap">
              {/* Exam Selector */}
              <select aria-label="Filter submissions by test"
                value={selectedTestFilter}
                onChange={(e) => setSelectedTestFilter(e.target.value)}
                className="w-full sm:w-72 min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2.5 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-emerald-500 shadow-xs"
              >
                <option value="all">All Exam Papers ({tests.length})</option>
                {tests.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.submissions || 0} attempts)
                  </option>
                ))}
              </select>

              {/* Release / Hold Results Button (Gated by Admin Permission) */}
              {selectedTestFilter !== "all" && (() => {
                const currentTest = tests.find((t) => t.id === selectedTestFilter);
                if (!currentTest) return null;
                const isReleased = currentTest.resultsReleased === true;
                return (
                  <button
                    onClick={() => handleToggleResults(currentTest.id, isReleased)}
                    disabled={releasingResults || !teacherCanReleaseResults}
                    title={!teacherCanReleaseResults ? "Locked by Admin — Admin must enable Faculty Result Release first" : ""}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition shadow-xs disabled:opacity-60 disabled:cursor-not-allowed ${
                      !teacherCanReleaseResults
                        ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                        : isReleased
                        ? "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                        : "bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-slate-900/15"
                    }`}
                  >
                    {!teacherCanReleaseResults ? (
                      <><Lock size={13} className="text-amber-600 dark:text-amber-400" /> Release Locked (Awaiting Admin Enable)</>
                    ) : isReleased ? (
                      <><Lock size={13} className="text-amber-500" /> Results Released (Click to Hold)</>
                    ) : (
                      <><Unlock size={13} /> Release Results Now</>
                    )}
                  </button>
                );
              })()}
            </div>
          </div>

          {/* Detailed Candidate Submissions & Proctoring Roster Table */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <ShieldAlert size={15} className="text-emerald-500"/>
                  Participants Roster & Evaluation Matrix
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">Click the eye icon to inspect candidate answer sheet and chronological timeline</p>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {submissions.filter(s => selectedTestFilter === "all" || s.testId === selectedTestFilter).length} Candidates
              </span>
            </div>

            {submissions.filter(s => selectedTestFilter === "all" || s.testId === selectedTestFilter).length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500 dark:text-slate-400">
                <Users size={32} className="mx-auto text-slate-300 dark:text-slate-600 mb-2"/>
                No candidate attempts logged for this exam paper yet. Students attempting the test will show up here in real-time.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800">
                    <tr>
                      {["Roll No", "Name", "Branch / Batch", "Email", "Marks", "Warnings", "Takeovers", "Long Absences", "Left to Grade", "Actions"].map((h) => (
                        <th key={h} className={`px-3 py-3 text-left font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider whitespace-nowrap ${h === "Actions" ? "sticky right-0 bg-slate-50 dark:bg-slate-800 border-l border-slate-100 dark:border-slate-700" : ""}`}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {submissions
                      .filter(s => selectedTestFilter === "all" || s.testId === selectedTestFilter)
                      .map((sub, idx) => (
                        <tr key={idx} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition">
                          <td className="px-3 py-3 font-mono font-bold text-slate-500 dark:text-slate-400">
                            {sub.rollNo || "—"}
                          </td>
                          <td className="px-3 py-3">
                            <div className="font-bold text-slate-900 dark:text-white">{sub.candidateName || "Unknown student"}</div>
                          </td>
                          <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                            {sub.branch || "—"}
                          </td>
                          <td className="px-3 py-3 text-slate-500 dark:text-slate-400 truncate max-w-[140px]">
                            {sub.candidateEmail || "—"}
                          </td>
                          <td className="px-3 py-3 font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                            {sub.score !== undefined ? `${Number(sub.score).toFixed(2)} / ${sub.totalMarks || 30}` : "Not Attempted"}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              (sub.warnings || sub.violations || 0) > 0 ? "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400" : "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            }`}>
                              {sub.warnings ?? sub.violations ?? 0}
                            </span>
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                              (sub.takeovers || 0) > 0 ? "bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400" : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                            }`}>
                              {sub.takeovers ?? 0}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {sub.longAbsences ? `${sub.longAbsences}s` : "0s"}
                          </td>
                          <td className="px-3 py-3 font-bold text-slate-500 dark:text-slate-400">
                            {sub.leftToGrade ?? 0}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap sticky right-0 bg-white dark:bg-slate-900 border-l border-slate-100 dark:border-slate-700">
                            <button
                              onClick={() => setSelectedCandidateAttempt(sub)}
                              aria-label={`View attempt by ${sub.candidateName || "student"}`}
                              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-500/20 font-bold transition text-xs"
                              title="View Candidate Answers & Proctoring Timeline"
                            >
                              <Eye size={14}/> <span className="hidden sm:inline">View Attempt</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ════════ CANDIDATE ATTEMPT & PROCTORING TIMELINE MODAL (CampX Image Reference) ════════ */}
          {selectedCandidateAttempt && (
            <div className="fixed inset-0 z-50 bg-slate-900/80 backdrop-blur-sm flex items-center justify-center p-4">
              <div role="dialog" aria-modal="true" aria-label="Attempt details" className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[90dvh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in duration-200">
                {/* Header */}
                <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 dark:bg-slate-800/30">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-black">
                      <User size={20} />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-slate-900 dark:text-white">
                        {selectedCandidateAttempt.candidateName || "Unknown student"}&apos;s Answers
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Roll: {selectedCandidateAttempt.rollNo || "—"} · {selectedCandidateAttempt.testTitle || "Mock Test"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300">
                      {selectedCandidateAttempt.score ?? "—"} / {selectedCandidateAttempt.totalMarks ?? "—"} marks
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {selectedCandidateAttempt.warnings ?? 0} warnings
                    </span>
                    <button
                      onClick={() => setSelectedCandidateAttempt(null)}
                      aria-label="Close attempt details"
                      className="p-2 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700 transition"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Body: Two Column View */}
                <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-3 lg:grid-rows-[minmax(0,1fr)] divide-y lg:divide-y-0 lg:divide-x divide-slate-100 dark:divide-slate-800">
                  {/* Left Column: Questions & Student Answers */}
                  <div className="lg:col-span-2 lg:overflow-y-auto p-4 sm:p-6 space-y-6">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Evaluated Questions ({selectedCandidateAttempt.totalQuestions || 10})
                    </h4>

                    {/* Resolve real test questions & student answers */}
                    {(() => {
                      const parentTest = tests.find((t) => t.id === selectedCandidateAttempt.testId);
                      const ansObj = Array.isArray(selectedCandidateAttempt.answers)
                        ? {}
                        : (selectedCandidateAttempt.selectedAnswers || selectedCandidateAttempt.answers || {});
                      const resolvedQuestions = Array.isArray(selectedCandidateAttempt.answers) && selectedCandidateAttempt.answers.length > 0
                        ? selectedCandidateAttempt.answers
                        : (parentTest?.questions || []).map((q, qIdx) => {
                            const selected = ansObj[qIdx] !== undefined ? ansObj[qIdx] : ansObj[String(qIdx)];
                            const correct = q.correctAnswer !== undefined ? q.correctAnswer : q.correct;
                            const opts = Array.isArray(q.options) && q.options.length > 0
                              ? q.options
                              : [q.optionA, q.optionB, q.optionC, q.optionD].filter(Boolean);
                            const isUnattempted = selected === undefined || selected === "";
                            const isCorrect = !isUnattempted && (typeof selected === "number" ? selected === correct : String(selected).toLowerCase() === String(q.blankAnswer || "").toLowerCase());
                            return {
                              qNum: qIdx + 1,
                              text: q.question || q.text,
                              options: opts,
                              selected,
                              correct,
                              marks: q.marks || 1,
                              isUnattempted,
                              isCorrect,
                              explanation: q.explanation,
                            };
                          });
                      return resolvedQuestions.map((q, qIdx) => (
                      <div key={qIdx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/50 dark:bg-slate-800/20">
                        <div className="flex flex-col-reverse items-start sm:flex-row sm:justify-between gap-2 gap-3">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white">
                            <span className="font-bold text-slate-500 dark:text-slate-400 mr-2">Q{q.qNum ?? (qIdx + 1)}.</span>
                            <FormattedText text={q.text} />
                          </p>
                          <span className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-black ${
                            q.isUnattempted ? "bg-slate-200 dark:bg-slate-800 text-slate-600" : q.isCorrect !== false ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400" : "bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400"
                          }`}>
                            {q.isUnattempted ? "Unattempted" : q.isCorrect !== false ? `+${q.marks || 1} Correct` : "Incorrect"}
                          </span>
                        </div>

                        {/* Options */}
                        <div className="space-y-1.5">
                          {(q.options || []).map((opt, oIdx) => {
                            const isSelected = q.selected === oIdx;
                            const isCorrect = q.correct === oIdx;
                            return (
                              <div
                                key={oIdx}
                                className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium border transition ${
                                  isSelected && isCorrect
                                    ? "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-500 text-emerald-800 dark:text-emerald-300"
                                    : isSelected && !isCorrect
                                    ? "bg-red-50 dark:bg-red-500/10 border-red-500 text-red-800 dark:text-red-300"
                                    : isCorrect
                                    ? "bg-emerald-50/50 dark:bg-emerald-500/5 border-emerald-400 text-emerald-700 dark:text-emerald-400"
                                    : "bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                }`}
                              >
                                <span>{opt}</span>
                                <div className="flex items-center gap-1.5">
                                  {isSelected && (
                                    <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[11px] font-bold">
                                      Candidate Choice
                                    </span>
                                  )}
                                  {isCorrect && (
                                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                                      <CheckCircle2 size={12} /> Correct
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-800/60 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800">
                            <span className="font-bold text-slate-700 dark:text-slate-300">Solution: </span>
                            {q.explanation}
                          </div>
                        )}
                      </div>
                      ));
                    })()}
                  </div>

                  {/* Right Column: Chronological Proctoring Event Feed */}
                  <div className="lg:overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/30 dark:bg-slate-900/50">
                    <h4 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <ShieldAlert size={14} className="text-emerald-500" />
                      Proctoring Event Timeline
                    </h4>

                    <div className="relative border-l-2 border-slate-200 dark:border-slate-800 ml-3 space-y-6 py-2">
                      <div className="relative pl-5">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-emerald-500 ring-4 ring-emerald-50 dark:ring-emerald-500/20" />
                        <div className="text-xs font-bold text-slate-900 dark:text-white">Exam Started</div>
                      </div>

                      {Number(selectedCandidateAttempt.longAbsences) > 0 && (<div className="relative pl-5">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-amber-500 ring-4 ring-amber-50 dark:ring-amber-500/20" />
                        <div className="text-xs font-bold text-slate-900 dark:text-white">Away for a Long Time</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Away {selectedCandidateAttempt.longAbsences}s in total
                        </div>
                      </div>)}

                      {(selectedCandidateAttempt.violationLog || []).map((entry, i) => (
                        <div key={i} className="relative pl-5">
                          <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-red-500 ring-4 ring-red-50 dark:ring-red-500/20" />
                          <div className="text-xs font-bold text-red-600 dark:text-red-400">Warning {i + 1}: {violationLabel(entry.type)}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {new Date(entry.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "medium" })}
                          </div>
                        </div>
                      ))}

                      {!selectedCandidateAttempt.violationLog?.length && (selectedCandidateAttempt.takeovers || 0) > 0 && (
                        <div className="relative pl-5">
                          <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-red-500 ring-4 ring-red-50 dark:ring-red-500/20" />
                          <div className="text-xs font-bold text-red-600 dark:text-red-400">Takeover / Tab Switch Warning</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {selectedCandidateAttempt.takeovers} app switch event(s) logged by browser focus
                          </div>
                        </div>
                      )}

                      <div className="relative pl-5">
                        <div className="absolute -left-1.5 top-1.5 w-3 h-3 rounded-full bg-blue-500 ring-4 ring-blue-50 dark:ring-blue-500/20" />
                        <div className="text-xs font-bold text-slate-900 dark:text-white">Exam Completed & Submitted</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {selectedCandidateAttempt.submittedAt ? new Date(selectedCandidateAttempt.submittedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Submission time not recorded"}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>)}

      {/* ════════ ASSIGN VIDEO ════════ */}
      {tab === "videos" && (<div className="space-y-5">
          <div>
            <h2 className="text-lg font-black text-slate-900 dark:text-white">Assign Video Lectures</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Link YouTube videos from GPA channel to student batches</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Form */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-red-600 dark:text-red-400 uppercase tracking-wider"><Video size={14}/> Assign New Lecture</div>

              {videoSuccess && (<div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 size={14}/> Video assigned! Students can now view it.
                </div>)}

              <form onSubmit={handleAssignVideo} className="space-y-4">
                <div>
                  <label htmlFor="teacher-dashboard-field-18" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Lecture Title *</label>
                  <input id="teacher-dashboard-field-18" value={videoTitle} onChange={(e) => setVideoTitle(e.target.value)} required placeholder="e.g. Lec 05 — Vedic Math Fast Division" className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition"/>
                </div>
                <div>
                  <label htmlFor="teacher-dashboard-field-19" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">YouTube URL *</label>
                  <input id="teacher-dashboard-field-19" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} required type="url" placeholder="https://www.youtube.com/watch?v=..." className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition"/>
                </div>
                <div>
                  <label htmlFor="teacher-dashboard-field-20" className="block text-[11px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider mb-1.5">Assign to Batch</label>
                  <select id="teacher-dashboard-field-20" value={videoBatch} onChange={(e) => setVideoBatch(e.target.value)} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-4 py-3 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 transition">
                    {BATCHES.map((b) => <option key={b}>{b}</option>)}
                  </select>
                </div>
                <CourseSelect id="video-course" courses={myCourses} value={videoCourseId} onChange={setVideoCourseId} />
                {videoError && <p role="alert" className="text-sm font-semibold text-red-700 dark:text-red-300">{videoError}</p>}
                <button type="submit" className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-sm font-bold transition shadow-md shadow-slate-900/15">
                  <Upload size={14}/> Assign to Students
                </button>
              </form>
            </div>

            {/* Videos list */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 shadow-sm">
              <h3 className="text-sm font-black text-slate-900 dark:text-white mb-3">Assigned Videos ({videos.length})</h3>
              <div className="space-y-2 max-h-[400px] overflow-y-auto">
                {videos.length === 0 ? (<div className="text-center py-8">
                    <Video size={28} className="mx-auto text-slate-300 dark:text-slate-600 mb-2"/>
                    <p className="text-xs text-slate-500 dark:text-slate-400">No videos assigned yet</p>
                  </div>) : videos.map((v) => (<div key={v.id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                    <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-500/10 flex items-center justify-center shrink-0">
                      <Video size={14} className="text-red-600 dark:text-red-400"/>
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{v.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{v.batch} · {v.views} views</p>
                    </div>
                    <a href={v.youtubeUrl} target="_blank" rel="noreferrer" className="p-1.5 rounded-lg bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-400 hover:text-red-600 transition">
                      <ArrowRight size={12}/>
                    </a>
                  </div>))}
              </div>
            </div>
          </div>
        </div>)}

      {tab === "question-bank" && (() => {
        // Group DB questions by bankId so separate Excel/manual imports appear as distinct Question Banks
        const bankGroupsMap = new Map();
        questionBank.forEach((q) => {
          const bId = q.bankId || "default_bank";
          if (!bankGroupsMap.has(bId)) {
            bankGroupsMap.set(bId, {
              bankId: bId,
              bankTitle: q.bankTitle || `${q.stream || "GPA"} Question Bank`,
              stream: q.stream || "General",
              createdByName: q.createdByName || "GPA Faculty",
              createdByEmail: q.createdByEmail || "",
              updatedAt: q.updatedAt || q.createdAt,
              source: q.source || "manual",
              items: [],
            });
          }
          bankGroupsMap.get(bId).items.push(q);
        });
        const bankGroups = Array.from(bankGroupsMap.values());
        const activeBank = openedBankId ? bankGroups.find((b) => b.bankId === openedBankId) : null;

        const insertQuestionToPaper = (q) => ({
          uid: `q_${Date.now()}_${Math.random()}`,
          section: q.section || SECTIONS[0],
          text: q.text || "",
          optionA: q.optionA || "",
          optionB: q.optionB || "",
          optionC: q.optionC || "",
          optionD: q.optionD || "",
          correct: typeof q.correct === "number" ? q.correct : 0,
          marks: q.marks || 1,
          negativeMarks: q.negativeMarks ?? 0.25,
          explanation: q.explanation || "",
          textHi: q.textHi || "",
          optionAHi: q.optionAHi || "",
          optionBHi: q.optionBHi || "",
          optionCHi: q.optionCHi || "",
          optionDHi: q.optionDHi || "",
          explanationHi: q.explanationHi || "",
          imageUrl: q.imageUrl || "",
        });

        // Filter questions either inside openedBank OR globally across all banks when searching
        const activeQuestionsSource = activeBank ? activeBank.items : questionBank;
        const searchTerm = (activeBank ? insideBankSearch : qbSearch).trim().toLowerCase();
        const filteredQuestions = activeQuestionsSource.filter((q) => {
          const matchSec = qbSectionFilter === "All" || (q.section || "").toLowerCase() === qbSectionFilter.toLowerCase();
          const matchSearch = !searchTerm ||
            `${plainText(q.text)} ${q.optionA || ""} ${q.optionB || ""} ${q.optionC || ""} ${q.optionD || ""} ${q.section || ""} ${q.stream || ""} ${q.bankTitle || ""} ${q.createdByName || ""}`.toLowerCase().includes(searchTerm);
          return matchSec && matchSearch;
        });

        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <BookOpen size={18} className="text-blue-600 dark:text-blue-400" />
                  {activeBank ? activeBank.bankTitle : "Permanent Faculty Question Bank (Database)"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {activeBank
                    ? `Uploaded by ${activeBank.createdByName}${activeBank.createdByEmail ? ` (${activeBank.createdByEmail})` : ""} · ${activeBank.items.length} questions`
                    : `${bankGroups.length} Question Bank batches · ${questionBank.length} total questions permanently stored in database`}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {activeBank && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenedBankId(null);
                        setInsideBankSearch("");
                      }}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition"
                    >
                      &larr; All Question Banks
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setQuestions((prev) => [...prev, ...activeBank.items.map(insertQuestionToPaper)]);
                        handleTabChange("builder");
                        setStep(2);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                    >
                      Add All ({activeBank.items.length}) to Paper
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => handleTabChange("builder")}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition"
                >
                  Open Exam Builder ({questions?.length || 0} Qs)
                </button>
              </div>
            </div>

            {/* Search & Section Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8 relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
                <input
                  type="text" aria-label="Search question bank"
                  value={activeBank ? insideBankSearch : qbSearch}
                  onChange={(e) => (activeBank ? setInsideBankSearch(e.target.value) : setQbSearch(e.target.value))}
                  placeholder={activeBank ? "Search inside this Question Bank by keyword, option, or topic..." : "Search across ALL Question Banks by keyword, teacher name, batch, or section..."}
                  className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-xs outline-none focus:border-blue-500"
                />
              </div>
              <div className="sm:col-span-4">
                <select aria-label="Filter questions by section"
                  value={qbSectionFilter}
                  onChange={(e) => setQbSectionFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold outline-none focus:border-blue-500"
                >
                  <option value="All">All Sections</option>
                  {SECTIONS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Separate Question Bank Cards (when not inside a bank & not actively searching globally) */}
            {!activeBank && !searchTerm && qbSectionFilter === "All" && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {bankGroups.map((grp) => (
                  <div key={grp.bankId} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 flex flex-col justify-between gap-4 hover:border-blue-400 transition">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-[11px] font-bold uppercase">
                          {grp.stream}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-[11px] font-extrabold">
                          {grp.items.length} Questions
                        </span>
                      </div>
                      <h3 className="text-sm font-black text-slate-900 dark:text-white line-clamp-2">{grp.bankTitle}</h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Updated by <strong className="text-slate-700 dark:text-slate-200">{grp.createdByName}</strong>
                        {grp.updatedAt ? ` · ${new Date(grp.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() => setOpenedBankId(grp.bankId)}
                        className="flex-1 py-2 rounded-xl bg-[#072167] hover:bg-[#0b2e8a] text-white text-xs font-bold transition"
                      >
                        Open Question Bank
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuestions((prev) => [...prev, ...grp.items.map(insertQuestionToPaper)]);
                          handleTabChange("builder");
                          setStep(2);
                        }}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                        title="Add all questions from this bank into Exam Paper"
                      >
                        + Use All
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Question List (shown inside an opened bank OR during keyword/section search) */}
            {(activeBank || searchTerm || qbSectionFilter !== "All") && (
              <div className="space-y-3 max-h-[580px] overflow-y-auto pr-1">
                {filteredQuestions.map((q, idx) => {
                  const opts = [q.optionA, q.optionB, q.optionC, q.optionD].filter((o) => o !== undefined && o !== "");
                  return (
                    <div key={q.id || idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400 text-[11px] font-bold uppercase">
                            {q.stream || "General"}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold">
                            {q.section || "General"}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            By: <strong>{q.createdByName || "GPA Faculty"}</strong>
                          </span>
                          {!activeBank && q.bankTitle && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">· {q.bankTitle}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setQuestions((prev) => [...prev, insertQuestionToPaper(q)]);
                              handleTabChange("builder");
                              setStep(2);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition"
                          >
                            <PlusCircle size={12} /> Add to Paper
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm("Delete this question permanently from Question Bank?")) return;
                              try {
                                await deleteQuestionBankItemApi(q.id);
                                setQuestionBank((prev) => prev.filter((item) => item.id !== q.id));
                              } catch (err) {
                                alert(err?.message || "Failed to delete question");
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 border border-red-200 dark:border-red-900 text-[11px] font-bold transition"
                          >
                            <Trash2 size={12} /> Delete
                          </button>
                        </div>
                      </div>

                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        Q{idx + 1}. <FormattedText text={q.text} />
                      </p>

                      {q.imageUrl && (
                        <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 max-w-xs">
                          <img src={q.imageUrl} alt="Question Diagram" className="max-h-32 w-auto object-contain rounded" />
                        </div>
                      )}

                      {opts.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                          {opts.map((opt, oIdx) => (
                            <div
                              key={oIdx}
                              className={`px-3 py-1.5 rounded-lg border ${
                                q.correct === oIdx
                                  ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold"
                                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300"
                              }`}
                            >
                              {["A", "B", "C", "D"][oIdx]}) {opt} {q.correct === oIdx ? "✓" : ""}
                            </div>
                          ))}
                        </div>
                      )}

                      {q.explanation && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-slate-100 dark:border-slate-800">
                          <strong>Explanation:</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
                {filteredQuestions.length === 0 && (
                  <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
                    No matching questions found for this keyword/section filter.
                  </div>
                )}
              </div>
            )}

            {questionBank.length === 0 && (
              <div className="text-center py-10 text-xs text-slate-500 dark:text-slate-400">
                No Question Banks saved yet. Import an Excel/XML file in Build Exam Paper or save manual questions to build your permanent Question Bank.
              </div>
            )}
          </div>
        );
      })()}
    </div>);
}
