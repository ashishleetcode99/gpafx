import { teacherPhoto } from './lectures.js';

// Lighter than Udemy's list, which asks for 5 lectures and a 200-word description
const MIN = { description: 100, highlights: 3, lectures: 3, bio: 50 };

const length = (text) => String(text || '').trim().length;

/**
 * What a new course needs before its teacher can send it to the admin.
 * `section` tells the page where the teacher fixes an item.
 */
export function courseChecklist(course, teacher) {
  return [
    { label: 'Course photo', done: Boolean(course.thumbnailUrl), section: 'details' },
    { label: `Description of at least ${MIN.description} letters`, done: length(course.description) >= MIN.description, section: 'details' },
    { label: `At least ${MIN.highlights} points on what students will learn`, done: (course.highlights?.length || 0) >= MIN.highlights, section: 'details' },
    { label: `At least ${MIN.lectures} lectures`, done: (course.videos?.length || 0) >= MIN.lectures, section: 'lectures' },
    { label: 'Your photo in your profile', done: Boolean(teacherPhoto(teacher)), section: 'profile' },
    { label: `About you (at least ${MIN.bio} letters) in your profile`, done: length(teacher?.bio) >= MIN.bio, section: 'profile' },
  ];
}
