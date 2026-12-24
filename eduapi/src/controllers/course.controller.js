import { db } from '../data/dbStore.js';
import { cleanLectures, courseForViewer } from '../data/lectures.js';
import { courseChecklist } from '../data/courseChecklist.js';
import { cleanImage, readDataImage } from '../data/images.js';
import { FULL_COURSE, approvalOf, canManageCourse, canViewCourse, isFullCourse, isLive } from '../data/courseAccess.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

const NOT_FOUND = { success: false, message: 'Course not found' };

const LEVELS = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'];
const MAX_PRICE = 100000000; // ₹10,00,000 in paise

/** Picks the editable course fields out of a request. Returns { fields } or { error }. Prices are in paise. */
function cleanCourseFields(body = {}) {
  const fields = {};
  const texts = { title: 200, category: 60, duration: 100, description: 5000 };
  for (const [name, max] of Object.entries(texts)) {
    if (body[name] === undefined) continue;
    const text = String(body[name]).trim();
    if (text.length > max) return { error: `The ${name} can have at most ${max} characters.` };
    fields[name] = text;
  }
  if (fields.title === '') return { error: 'Enter a course title.' };
  if (body.level !== undefined) {
    if (!LEVELS.includes(body.level)) return { error: 'Choose a valid level.' };
    fields.level = body.level;
  }
  if (body.highlights !== undefined) {
    if (!Array.isArray(body.highlights)) return { error: 'Highlights must be a list.' };
    fields.highlights = body.highlights.map((h) => String(h).trim().slice(0, 200)).filter(Boolean).slice(0, 12);
  }
  if (body.thumbnailUrl !== undefined) {
    const { image, error } = cleanImage(body.thumbnailUrl);
    if (error) return { error };
    fields.thumbnailUrl = image;
  }
  for (const name of ['price', 'originalPrice']) {
    if (body[name] === undefined) continue;
    const amount = Number(body[name]);
    if (!Number.isInteger(amount) || amount < 100 || amount > MAX_PRICE) return { error: 'Enter a price of at least ₹1.' };
    fields[name] = amount;
  }
  return { fields };
}

function uniqueSlug(title) {
  // Titles written only in Hindi leave nothing after this
  const wanted = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'course';
  let slug = wanted;
  for (let n = 2; db.getCourseByIdOrSlug(slug) || ['mine', 'approvals'].includes(slug); n++) slug = `${wanted}-${n}`;
  return slug;
}

const audit = (req, action, course, details) => recordAuditLog({
  action,
  actorId: req.authUser.id,
  actorRole: req.authUser.role,
  targetId: course.id,
  details: `${course.title}${details ? `: ${details}` : ''}`,
});

/** The course as its teacher last left it, including changes that are not live yet. */
const withRevision = (course) => ({ ...course, ...course.revision?.changes });

/** The latest edits as `user` would see them once live. The photo stays inside, because its address serves the live one. */
function latestForViewer(course, user) {
  const { revision, ...latest } = withRevision(course);
  return { ...courseForViewer(latest, user), thumbnailUrl: latest.thumbnailUrl };
}

const stateOf = (course) => (course.revision ? course.revision.status : approvalOf(course));

/** Applies an edit. A teacher's edit of an approved course waits in `revision`, so the live one stays as it is. */
function saveEdit(user, course, fields) {
  if (user.role === 'admin' || approvalOf(course) !== 'APPROVED') return db.updateCourse(course.id, fields);
  return db.updateCourse(course.id, {
    revision: {
      ...course.revision,
      status: course.revision?.status || 'DRAFT',
      changes: { ...course.revision?.changes, ...fields },
    },
  });
}

/** Finds a course the user may change, or answers the request and returns null. */
function editableCourse(req, res) {
  const course = db.getCourseByIdOrSlug(req.params.id);
  if (!course) {
    res.status(404).json(NOT_FOUND);
    return null;
  }
  if (!canManageCourse(req.authUser, course)) {
    res.status(403).json({ success: false, message: 'You can only change your own courses.' });
    return null;
  }
  if (req.authUser.role === 'teacher' && stateOf(course) === 'PENDING') {
    res.status(409).json({ success: false, message: 'This course is with the admin for approval. You can edit it after the decision.' });
    return null;
  }
  return course;
}

export const getCourses = (req, res) => {
  try {
    const { category, q } = req.query;
    // Admins manage courses from this list, so they also get the ones that are not live
    let list = db.getCourses().filter((c) => req.authUser?.role === 'admin' || isLive(c));

    if (category && category.toLowerCase() !== "all") {
      list = list.filter(c => c.category?.toLowerCase() === category.toLowerCase());
    }

    if (q) {
      const term = q.toLowerCase();
      list = list.filter(c => 
        c.title?.toLowerCase().includes(term) ||
        c.description?.toLowerCase().includes(term) ||
        c.category?.toLowerCase().includes(term)
      );
    }

    return res.json({ success: true, count: list.length, data: list.map((c) => courseForViewer(c, req.authUser)) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** GET /api/courses/mine: a teacher's own courses in every state, showing their latest edits. */
export const getMyCourses = (req, res) => {
  try {
    const mine = db.getCourses().filter((c) => !isFullCourse(c) && (req.authUser.role === 'admin' || canManageCourse(req.authUser, c)));
    const data = mine.map((course) => {
      const { revision, ...latest } = withRevision(course);
      return {
        ...latest,
        live: isLive(course),
        state: stateOf(course),
        reviewNote: revision ? revision.note : course.reviewNote,
        // Only a course that was never approved goes through the checklist
        checklist: approvalOf(course) === 'APPROVED' ? null : courseChecklist(latest, db.getUserById(course.instructorId)),
      };
    });
    return res.json({ success: true, count: data.length, data });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** GET /api/courses/approvals: new courses and edits of live courses that wait for an admin. */
export const getApprovals = (req, res) => {
  try {
    const waiting = db.getCourses().filter((c) => stateOf(c) === 'PENDING').map((course) => {
      const { revision } = course;
      return {
        ...latestForViewer(course, req.authUser),
        submittedAt: revision ? revision.submittedAt : course.submittedAt,
        // What is live now, only for the fields the teacher wants to change
        current: revision ? Object.fromEntries(Object.keys(revision.changes).map((key) => [key, course[key] ?? null])) : null,
      };
    });
    waiting.sort((a, b) => String(a.submittedAt).localeCompare(String(b.submittedAt)));
    return res.json({ success: true, count: waiting.length, data: waiting });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const getCourseByIdOrSlug = (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const course = db.getCourseByIdOrSlug(idOrSlug);
    if (!canViewCourse(req.authUser, course)) {
      return res.status(404).json({ success: false, message: `Course not found with id or slug: ${idOrSlug}` });
    }
    return res.json({ success: true, data: courseForViewer(course, req.authUser) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** GET /api/courses/:id/preview: the course with its latest edits, as a visitor who has not paid will see it. */
export const previewCourse = (req, res) => {
  try {
    const course = db.getCourseByIdOrSlug(req.params.id);
    if (!canManageCourse(req.authUser, course)) return res.status(404).json(NOT_FOUND);
    return res.json({ success: true, data: latestForViewer(course, null) });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** GET /api/courses/:id/photo: the uploaded photo of a live course. */
export const getCoursePhoto = (req, res) => {
  try {
    const course = db.getCourseByIdOrSlug(req.params.id);
    const photo = isLive(course) && readDataImage(course.thumbnailUrl);
    if (!photo) return res.status(404).json({ success: false, message: 'Photo not found' });
    // The address has a version in it, so a new photo gets a new address
    return res.set({ 'Content-Type': photo.type, 'Cache-Control': 'public, max-age=604800' }).send(photo.bytes);
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const createCourse = (req, res) => {
  try {
    const isAdmin = req.authUser.role === 'admin';
    const { fields, error } = cleanCourseFields(req.body);
    if (error) return res.status(400).json({ success: false, message: error });
    if (!fields.title || !fields.price) {
      return res.status(400).json({ success: false, message: "Title and price are required" });
    }

    const isFull = isAdmin && req.body.courseType === FULL_COURSE;
    if (isFull && db.getCourses().some(isFullCourse)) {
      return res.status(409).json({ success: false, message: 'There is already a full course. Edit that one in Manage Courses.' });
    }
    let instructorId = isFull ? null : req.authUser.id;
    if (isAdmin && !isFull) {
      const teacher = db.getUserById(req.body.instructorId);
      if (teacher?.role !== 'teacher') {
        return res.status(400).json({ success: false, message: 'Choose the teacher of this course.' });
      }
      instructorId = teacher.id;
    }

    const newCourse = {
      id: `course_${Date.now()}`,
      slug: uniqueSlug(fields.title),
      title: fields.title,
      description: fields.description || '',
      category: fields.category || "BANKING",
      level: fields.level || "BEGINNER",
      price: fields.price,
      originalPrice: fields.originalPrice || fields.price,
      duration: fields.duration || '',
      thumbnailUrl: fields.thumbnailUrl || '',
      highlights: fields.highlights || [],
      rating: 0,
      totalRatings: 0,
      lessons: 0,
      tests: 0,
      videos: [],
      instructorId,
      courseType: isFull ? FULL_COURSE : 'TEACHER',
      approvalStatus: isAdmin ? 'APPROVED' : 'DRAFT',
      isPublished: true,
      createdAt: new Date().toISOString()
    };

    const saved = db.addCourse(newCourse);
    audit(req, 'COURSE_CREATED', saved);
    return res.status(201).json({ success: true, message: "Course created successfully", data: saved });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const updateCourse = (req, res) => {
  try {
    const course = editableCourse(req, res);
    if (!course) return undefined;
    // Lectures have their own validated route
    const { fields, error } = cleanCourseFields(req.body);
    if (error) return res.status(400).json({ success: false, message: error });

    if (req.authUser.role === 'admin') {
      if (typeof req.body.isPublished === 'boolean') fields.isPublished = req.body.isPublished;
      if (req.body.instructorId !== undefined && !isFullCourse(course)) {
        const teacher = db.getUserById(req.body.instructorId);
        if (teacher?.role !== 'teacher') {
          return res.status(400).json({ success: false, message: 'Choose the teacher of this course.' });
        }
        fields.instructorId = teacher.id;
      }
    }
    if (Object.keys(fields).length === 0) {
      return res.status(400).json({ success: false, message: 'Nothing to change was sent.' });
    }
    const updated = saveEdit(req.authUser, course, fields);
    audit(req, 'COURSE_UPDATED', updated, Object.keys(fields).join(', '));
    return res.json({ success: true, message: "Course updated successfully", data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** PUT /api/courses/:id/lectures: replaces the course's lecture list, in the order sent. */
export const updateLectures = (req, res) => {
  try {
    const course = editableCourse(req, res);
    if (!course) return undefined;
    if (isFullCourse(course)) {
      return res.status(400).json({ success: false, message: 'The full course has no lectures of its own. Add them to a teacher\'s course.' });
    }
    // A teacher works on their latest edit, an admin on what is live
    const existing = (req.authUser.role === 'admin' ? course : withRevision(course)).videos;
    const { lectures, error } = cleanLectures(req.body?.lectures, existing);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }
    saveEdit(req.authUser, course, { videos: lectures });
    audit(req, 'COURSE_LECTURES_UPDATED', course, `${existing?.length || 0} -> ${lectures.length} lectures`);
    return res.json({ success: true, message: "Lectures saved", data: lectures });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** POST /api/courses/:id/submit: a teacher sends a new course, or edits of a live one, to the admin. */
export const submitForApproval = (req, res) => {
  try {
    const course = editableCourse(req, res);
    if (!course) return undefined;
    const isRevision = approvalOf(course) === 'APPROVED';
    if (isRevision && !course.revision) {
      return res.status(400).json({ success: false, message: 'There are no new changes to send.' });
    }
    if (!withRevision(course).videos?.length) {
      return res.status(400).json({ success: false, message: 'Add at least one lecture before you send the course.' });
    }
    // Changes to a live course are not held back, so a teacher can fix a small thing quickly
    const missing = isRevision ? [] : courseChecklist(course, req.authUser).filter((item) => !item.done);
    if (missing.length) {
      return res.status(400).json({ success: false, message: `Still needed: ${missing.map((item) => item.label).join('; ')}.` });
    }

    const submittedAt = new Date().toISOString();
    db.updateCourse(course.id, isRevision
      ? { revision: { ...course.revision, status: 'PENDING', note: '', submittedAt } }
      : { approvalStatus: 'PENDING', reviewNote: '', submittedAt });
    audit(req, 'COURSE_SUBMITTED', course, isRevision ? 'changes' : 'new course');
    db.createNotification({
      title: isRevision ? 'Course changes to approve' : 'New course to approve',
      message: `${req.authUser.name} sent "${withRevision(course).title}" for approval.`,
      category: 'system',
      targetAudience: 'admin',
      priority: 'high',
      senderRole: 'teacher',
      senderName: req.authUser.name,
      actionUrl: '/dashboard/admin?tab=course-approvals',
    });
    return res.json({ success: true, message: 'Sent to the admin for approval.' });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/** POST /api/courses/:id/review { decision: 'APPROVED' | 'REJECTED', note } */
export const reviewCourse = (req, res) => {
  try {
    const { decision } = req.body || {};
    const note = String(req.body?.note || '').trim().slice(0, 1000);
    const course = db.getCourseByIdOrSlug(req.params.id);
    if (!course) return res.status(404).json(NOT_FOUND);
    if (!['APPROVED', 'REJECTED'].includes(decision)) {
      return res.status(400).json({ success: false, message: "Decision must be 'APPROVED' or 'REJECTED'" });
    }
    if (decision === 'REJECTED' && !note) {
      return res.status(400).json({ success: false, message: 'Write the reason, so the teacher knows what to fix.' });
    }
    if (stateOf(course) !== 'PENDING') {
      return res.status(409).json({ success: false, message: 'This course is not waiting for approval.' });
    }

    const review = { reviewedAt: new Date().toISOString(), reviewedBy: req.authUser.id };
    const isRevision = Boolean(course.revision);
    let patch;
    if (!isRevision) patch = { approvalStatus: decision, reviewNote: note, ...review };
    else if (decision === 'APPROVED') patch = { ...course.revision.changes, revision: null, ...review };
    else patch = { revision: { ...course.revision, status: 'REJECTED', note } };
    const updated = db.updateCourse(course.id, patch);

    audit(req, `COURSE_${decision}`, updated, note);
    db.createNotification({
      title: decision === 'APPROVED' ? 'Your course is approved' : 'Your course needs changes',
      message: decision === 'APPROVED'
        ? `"${updated.title}" is now live on the website.`
        : `"${withRevision(updated).title}" was not approved. Reason: ${note}`,
      category: 'system',
      userId: course.instructorId,
      priority: 'high',
      senderName: 'GPA Admin',
      actionUrl: '/dashboard/teacher?tab=courses',
    });
    return res.json({ success: true, message: `Course ${decision.toLowerCase()}`, data: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteCourse = (req, res) => {
  try {
    const { id } = req.params;
    const removed = db.deleteCourse(id);
    if (!removed) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }
    audit(req, 'COURSE_DELETED', removed);
    return res.json({ success: true, message: "Course deleted successfully", data: removed });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
