import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CourseForm from "@/components/CourseForm";
import { createCourseApi, fetchAllUsersAdmin, fetchCourses, saveCourseLectures } from "@/api/apiClient";
import { isFullCourse } from "@/utils/courses";
import { CARD, ERROR_TEXT, INPUT, LABEL, SUCCESS_TEXT } from "@/utils/formStyles";

export default function CreateCoursePage() {
  // null until loaded
  const [teachers, setTeachers] = useState(null);
  const [courses, setCourses] = useState([]);
  // The course whose details fill the form, or "" for an empty form
  const [templateId, setTemplateId] = useState(useSearchParams().get("from") || "");
  const [copyLectures, setCopyLectures] = useState(true);
  const [lecturesError, setLecturesError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [courseType, setCourseType] = useState("TEACHER");
  const [instructorId, setInstructorId] = useState("");
  const [saved, setSaved] = useState(null);
  const resultRef = useRef(null);
  const hasFullCourse = courses.some(isFullCourse);
  const templates = courses.filter((c) => !isFullCourse(c));
  const template = templates.find((c) => c.id === templateId);
  const lectures = template?.videos || [];

  useEffect(() => {
    let active = true;
    Promise.all([fetchAllUsersAdmin(), fetchCourses()]).then(
      ([users, list]) => {
        if (!active) return;
        if (!users) {
          setLoadError("Teachers could not be loaded. Refresh the page and try again.");
          return;
        }
        setTeachers(users.filter((u) => u.role === "teacher"));
        setCourses(list);
        setInstructorId(list.find((c) => c.id === templateId)?.instructorId || "");
      },
      (err) => { if (active) setLoadError(err.message); },
    );
    return () => { active = false; };
  }, []);

  // The form is long, so bring the result into view after saving
  useEffect(() => { if (saved) resultRef.current?.scrollIntoView({ block: "center" }); }, [saved]);

  const chooseTemplate = (id) => {
    setTemplateId(id);
    setCopyLectures(true);
    setCourseType("TEACHER");
    setInstructorId(templates.find((c) => c.id === id)?.instructorId || "");
  };

  const create = async (fields) => {
    let course = await createCourseApi({ ...fields, courseType, instructorId });
    setLecturesError("");
    if (courseType === "TEACHER" && copyLectures && lectures.length > 0) {
      try {
        course = { ...course, videos: await saveCourseLectures(course.id, lectures) };
      } catch (err) {
        // The course itself is saved, so sending the form again would make a second one
        setLecturesError(`The course was added, but its lectures were not copied: ${err.message}`);
      }
    }
    setCourses((prev) => [course, ...prev]);
    setSaved(course);
    setCourseType("TEACHER");
    setTemplateId("");
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div>
        <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 dark:text-white">Create a new course</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">A course you create goes on the website at once.</p>
      </div>
      <p ref={resultRef} role="status" className={saved ? SUCCESS_TEXT : "sr-only"}>
        {saved && <>"{saved.title}" is on the website. <Link href="/dashboard/admin/manage-courses" className="underline">{isFullCourse(saved) || saved.videos?.length ? "See all courses" : "Add its lectures"}</Link></>}
      </p>
      {loadError && <p role="alert" className={ERROR_TEXT}>{loadError}</p>}
      {lecturesError && <p role="alert" className={ERROR_TEXT}>{lecturesError}</p>}
      <div className={CARD}>
        <div className="mb-6 pb-6 border-b border-slate-200 dark:border-slate-800">
          <label htmlFor="course-template" className={LABEL}>Start from an existing course</label>
          <select id="course-template" value={template ? templateId : ""} onChange={(e) => chooseTemplate(e.target.value)} className={INPUT}>
            <option value="">Empty form</option>
            {templates.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          {template && (
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Its details are filled in below. Change what you want and choose a photo for the new course. The old course stays as it is.</p>
          )}
          {lectures.length > 0 && courseType === "TEACHER" && (
            <label className="mt-1 flex items-center gap-2 min-h-11 text-sm text-slate-800 dark:text-slate-200">
              <input type="checkbox" className="w-4 h-4" checked={copyLectures} onChange={(e) => setCopyLectures(e.target.checked)} />
              Copy its lectures too ({lectures.length})
            </label>
          )}
        </div>
        {/* The key refills the form when another template is chosen and empties it after a course is saved */}
        <CourseForm key={`${saved?.id}-${template?.id}`} course={template && { ...template, thumbnailUrl: "" }} submitLabel="Create course" onSubmit={create}>
          <fieldset>
            <legend className={LABEL}>Course type</legend>
            <label className="flex items-center gap-2 min-h-11 text-sm text-slate-800 dark:text-slate-200">
              <input type="radio" name="course-type" className="w-4 h-4" checked={courseType === "TEACHER"} onChange={() => setCourseType("TEACHER")} />
              One teacher's course
            </label>
            <label className="flex items-center gap-2 min-h-11 text-sm text-slate-800 dark:text-slate-200">
              <input type="radio" name="course-type" className="w-4 h-4" disabled={hasFullCourse} checked={courseType === "FULL"} onChange={() => setCourseType("FULL")} />
              Full course: opens every teacher's courses, new ones too{hasFullCourse && " (you already have one)"}
            </label>
          </fieldset>
          {courseType === "TEACHER" && (
            <div>
              <label htmlFor="course-teacher" className={LABEL}>Teacher</label>
              <select id="course-teacher" required value={instructorId} onChange={(e) => setInstructorId(e.target.value)} className={INPUT}>
                <option value="">Choose a teacher</option>
                {teachers?.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              {teachers?.length === 0 && (
                <p role="alert" className={`mt-2 ${ERROR_TEXT}`}>There are no teachers yet, and a course needs one. <Link href="/dashboard/admin?tab=teachers" className="font-semibold underline">Add a teacher first</Link></p>
              )}
            </div>
          )}
        </CourseForm>
      </div>
    </div>
  );
}
