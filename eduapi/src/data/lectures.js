import { db } from './dbStore.js';
import { imageVersion, readDataImage } from './images.js';
import { canManageCourse, canStudyCourse, isFullCourse, isLive } from './courseAccess.js';

const MAX_LECTURES = 500;
const YOUTUBE_HOSTS = ['youtube.com', 'youtube-nocookie.com', 'youtu.be'];
const VIDEO_ID = /^[\w-]{11}$/;
const DURATION = /^\d{1,3}:[0-5]\d(:[0-5]\d)?$/;

/** Returns the video ID of a YouTube watch, share, embed, shorts or live link, or null. */
export function youtubeVideoId(link) {
  let url;
  try {
    const text = String(link || '').trim();
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  if (!YOUTUBE_HOSTS.includes(host)) return null;
  const [first, second] = url.pathname.split('/').filter(Boolean);
  const id = host === 'youtu.be'
    ? first
    : ['embed', 'shorts', 'live', 'v'].includes(first) ? second : url.searchParams.get('v');
  return VIDEO_ID.test(id || '') ? id : null;
}

/**
 * Checks a full lecture list and returns { lectures } or { error }.
 * Lectures already in the course keep their id, so student progress survives an edit.
 * Lectures of one chapter are kept together, in the order their chapter first appears.
 */
export function cleanLectures(input, existing = []) {
  if (!Array.isArray(input)) return { error: 'A list of lectures is required.' };
  if (input.length > MAX_LECTURES) return { error: `A course can have at most ${MAX_LECTURES} lectures.` };

  const unusedIds = new Set(existing.map((v) => v.id));
  const lectures = [];
  for (const [i, item] of input.entries()) {
    const title = String(item?.title || '').trim();
    const chapter = String(item?.chapter || '').trim();
    const duration = String(item?.duration || '').trim();
    const videoId = youtubeVideoId(item?.youtubeUrl);
    if (!title || title.length > 200) return { error: `Lecture ${i + 1}: enter a title of up to 200 characters.` };
    if (chapter.length > 100) return { error: `Lecture ${i + 1}: a chapter name can have at most 100 characters.` };
    if (!videoId) return { error: `Lecture ${i + 1}: enter the link of a single YouTube video.` };
    if (duration && !DURATION.test(duration)) return { error: `Lecture ${i + 1}: write the duration like 45:30 or 1:05:00.` };
    lectures.push({
      id: unusedIds.delete(item.id) ? item.id : `lec_${Date.now()}_${i}`,
      title,
      ...(chapter && { chapter }),
      duration,
      youtubeUrl: `https://www.youtube.com/watch?v=${videoId}`,
      isFree: item.isFree === true,
    });
  }
  const chapters = [...new Set(lectures.map((l) => l.chapter))];
  return { lectures: chapters.flatMap((name) => lectures.filter((l) => l.chapter === name)) };
}

/** The photo a teacher uploaded, or ''. The cartoon every new account starts with does not count. */
export function teacherPhoto(teacher) {
  const photo = teacher?.profileImage || teacher?.avatar || '';
  return photo.includes('dicebear.com') ? '' : photo;
}

/** The public part of a teacher's account. */
function instructorOf(course) {
  const teacher = course.instructorId && db.getUserById(course.instructorId);
  if (!teacher) return null;
  return {
    name: teacher.name,
    title: teacher.designation || teacher.title || '',
    profileImage: teacherPhoto(teacher),
    bio: teacher.bio || '',
    qualification: teacher.qualification || '',
    experience: teacher.experienceYears || '',
  };
}

const PRIVATE_FIELDS = ['revision', 'approvalStatus', 'reviewNote', 'submittedAt', 'reviewedAt', 'reviewedBy'];

/**
 * The course as this viewer may see it: with its teacher's name, without review details unless
 * they manage it, and without paid video links unless they may study it.
 */
export function courseForViewer(course, user) {
  if (!course) return course;
  const view = { ...course, instructor: instructorOf(course) };
  if (!canManageCourse(user, course)) PRIVATE_FIELDS.forEach((field) => delete view[field]);
  // Course lists would be megabytes with every uploaded photo inside, so a live one gets an address
  if (isLive(course) && readDataImage(course.thumbnailUrl)) {
    view.thumbnailUrl = `/api/courses/${encodeURIComponent(course.id)}/photo?v=${imageVersion(course.thumbnailUrl)}`;
  }
  if (isFullCourse(course)) {
    view.includes = db.getCourses()
      .filter((c) => !isFullCourse(c) && isLive(c))
      .map((c) => ({ id: c.id, slug: c.slug, title: c.title, category: c.category, lectures: c.videos?.length || 0, instructor: instructorOf(c) }));
  }
  if (Array.isArray(course.videos) && !canStudyCourse(user, course)) {
    view.videos = course.videos.map((video) => {
      if (video.isFree) return video;
      const { youtubeUrl, ...locked } = video;
      return locked;
    });
  }
  return view;
}

export const enrollmentForViewer = (enrollment, user) =>
  enrollment && { ...enrollment, course: courseForViewer(enrollment.course, user) };
