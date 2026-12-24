// Course progress comes from the lectures a student ticks off in the course
// player, which stores their ids per course in localStorage.
const storageKey = (course) => `gpa_completed_lessons_${course.id}`;

/** Ids of the ticked lectures that are still in the course. */
export function getCompletedLectures(course) {
  const videos = course?.videos || [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(course)) || "[]");
    if (!Array.isArray(saved)) return [];
    // Older visits stored list positions instead of ids
    const ids = new Set(saved.map((entry) => (typeof entry === "number" ? videos[entry]?.id : entry)));
    return videos.filter((v) => ids.has(v.id)).map((v) => v.id);
  } catch {
    // Unreadable saved progress counts as none
    return [];
  }
}

export function saveCompletedLectures(course, ids) {
  try {
    localStorage.setItem(storageKey(course), JSON.stringify(ids));
  } catch (err) {
    console.warn("Lecture progress could not be saved in this browser:", err);
  }
}

export function getCourseProgress(course) {
  const total = course?.videos?.length || 0;
  const done = total ? getCompletedLectures(course).length : 0;
  return { done, total, percent: total ? Math.round((done / total) * 100) : 0 };
}
