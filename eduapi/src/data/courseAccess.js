import { db } from './dbStore.js';

// One place decides who may see, manage and study a course. Controllers ask here.

export const FULL_COURSE = 'FULL';

export const isFullCourse = (course) => course?.courseType === FULL_COURSE;

// Courses saved before approvals existed have no approvalStatus and count as approved
export const approvalOf = (course) => course.approvalStatus || 'APPROVED';

/** On sale: approved by an admin and not hidden. */
export const isLive = (course) => Boolean(course) && approvalOf(course) === 'APPROVED' && course.isPublished !== false;

export function canManageCourse(user, course) {
  if (!user || !course) return false;
  if (user.role === 'admin') return true;
  return user.role === 'teacher' && !isFullCourse(course) && course.instructorId === user.id;
}

const isApproved = (user, courseId) => db.getEnrollmentByStudentAndCourse(user.id, courseId)?.status === 'APPROVED';

/** Has paid for the course itself, or for the full course while this course is live. */
export function hasBought(user, course) {
  if (!user || !course) return false;
  if (isApproved(user, course.id)) return true;
  if (isFullCourse(course) || !isLive(course)) return false;
  return (db.getCourses() || []).some((c) => isFullCourse(c) && isApproved(user, c.id));
}

export const canStudyCourse = (user, course) => canManageCourse(user, course) || hasBought(user, course);

/** May open the course page at all. Drafts and hidden courses look like they do not exist. */
export const canViewCourse = (user, course) => isLive(course) || canStudyCourse(user, course);

/** Tests, notes and videos without a course are free for everyone. */
export function canUseMaterial(user, item) {
  if (!item.courseId) return true;
  return canStudyCourse(user, db.getCourseByIdOrSlug(item.courseId));
}

/** Whether staff may edit an item and see its private side, such as answers and student results. */
export function canManageMaterial(user, item) {
  if (user?.role === 'admin') return true;
  if (user?.role !== 'teacher' || !item) return false;
  if (item.createdBy) return item.createdBy === user.id;
  // Older items have no owner; every teacher could already work with those
  return !item.courseId || canManageCourse(user, db.getCourseByIdOrSlug(item.courseId));
}

/** Checks the course a teacher picked for new material. Returns { courseId } or { error }. */
export function courseForMaterial(user, courseId) {
  if (!courseId) return { courseId: null };
  const course = db.getCourseByIdOrSlug(courseId);
  if (!course || isFullCourse(course) || !canManageCourse(user, course)) {
    return { error: 'Choose one of your own courses.' };
  }
  return { courseId: course.id };
}
