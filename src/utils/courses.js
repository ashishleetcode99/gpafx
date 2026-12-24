/** One course that opens every teacher's course. */
export const isFullCourse = (course) => course?.courseType === "FULL";

/** Only an admin ever receives courses that are not on sale. */
export const isOnSale = (course) => course.isPublished !== false && (course.approvalStatus || "APPROVED") === "APPROVED";

/** Discount in percent, or 0 when there is no higher original price. */
export const discountOf = ({ price, originalPrice }) =>
  originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;

/** Prices are stored in paise. */
export const rupees = (paise) => `₹${((paise || 0) / 100).toLocaleString("en-IN")}`;

/** Groups lectures by chapter. `index` is the lecture's place in the whole course, and a course without chapters is one group. */
export function chaptersOf(lectures = []) {
  const chapters = new Map();
  lectures.forEach((lecture, index) => {
    const name = lecture.chapter || "";
    if (!chapters.has(name)) chapters.set(name, { name, lectures: [] });
    chapters.get(name).lectures.push({ ...lecture, index });
  });
  return [...chapters.values()];
}

/** The heading of a chapter. Lectures without one need a heading only next to real chapters. */
export const chapterTitle = (chapter, chapters) => chapter.name || (chapters.length > 1 ? "Other lectures" : "");
