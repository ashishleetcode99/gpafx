import { db } from '../data/dbStore.js';
import { enrollmentForViewer } from '../data/lectures.js';
import { canManageCourse, hasBought, isLive } from '../data/courseAccess.js';
import { priceFor } from '../data/pricing.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

const UTR = /^\d{12}$/;

/** A payment that already claims this UTR. A rejected one does not, so a typo or a false claim cannot block the real payer. */
const paymentWithUtr = (utr) =>
  db.getEnrollments().find((e) => e.utrNumber === utr && e.status !== 'REJECTED');

/** What a teacher may know about a student of their course: no phone, payment or screenshot. */
const forTeacher = ({ id, userId, studentName, studentEmail, courseId, courseTitle, status, enrolledAt, course }) =>
  ({ id, userId, studentName, studentEmail, courseId, courseTitle, status, enrolledAt, course });

/**
 * GET /api/enrollments
 * Supports query params: userId, status, courseId
 * Students read only their own enrollments, teachers only the approved students of their courses.
 */
export const getEnrollments = (req, res) => {
  try {
    const { userId, status, courseId } = req.query;
    const effectiveUserId =
      req.authUser.role === 'student'
        ? req.authUser.id
        : (userId || undefined);

    let enrollments = db.getEnrollments({
      userId: effectiveUserId,
      status,
      courseId
    });
    if (req.authUser.role === 'teacher') {
      enrollments = enrollments
        .filter((e) => e.status === 'APPROVED' && canManageCourse(req.authUser, e.course))
        .map(forTeacher);
    }

    return res.json({
      success: true,
      count: enrollments.length,
      data: enrollments.map((e) => enrollmentForViewer(e, req.authUser))
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * GET /api/enrollments/status
 * Query params: userId, courseId
 * Returns { success: true, status: "APPROVED" | "PENDING" | "REJECTED" | "NONE", enrollment }
 */
export const getEnrollmentStatus = (req, res) => {
  try {
    const userId =
      req.authUser.role === 'admin'
        ? (req.query.userId || req.authUser.id)
        : req.authUser.id;
    const { courseId } = req.query;

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: "'courseId' query parameter is required"
      });
    }

    const enrollment = db.getEnrollmentByStudentAndCourse(userId, courseId);
    // Bought the full course, which opens this one too
    if (enrollment?.status !== 'APPROVED' && userId === req.authUser.id && hasBought(req.authUser, db.getCourseByIdOrSlug(courseId))) {
      return res.json({ success: true, status: "APPROVED", viaFullCourse: true, enrollment: null });
    }
    if (!enrollment) {
      return res.json({
        success: true,
        status: "NONE",
        enrollment: null
      });
    }

    return res.json({
      success: true,
      status: enrollment.status || "APPROVED",
      enrollment: enrollmentForViewer(enrollment, req.authUser)
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/enrollments/submit-payment
 * Accepts { courseId, couponCode, utrNumber, studentName, studentPhone, screenshotUrl }
 * Sets status to "PENDING". The student comes from the login, the amount from the course and coupon.
 * A UTR is needed unless a coupon makes the course free.
 * Returns created enrollment.
 */
export const submitPayment = (req, res) => {
  try {
    const {
      studentName,
      studentPhone,
      courseId,
      couponCode,
      screenshotUrl
    } = req.body;
    const utrNumber = String(req.body.utrNumber || '').replace(/\s/g, '');

    const studentIdentifier = req.authUser.id;
    if (req.authUser.role !== 'student') {
      return res.status(403).json({ success: false, message: 'Sign in with a student account to buy a course.' });
    }

    const course = db.getCourseByIdOrSlug(courseId);
    if (!isLive(course)) {
      return res.status(404).json({
        success: false,
        message: 'This course is not on sale.'
      });
    }

    const existing = db.getEnrollmentByStudentAndCourse(studentIdentifier, course.id);
    if (existing && (existing.status === 'APPROVED' || existing.status === 'PENDING')) {
      return res.status(409).json({
        success: false,
        message: existing.status === 'APPROVED'
          ? 'You are already enrolled in this course.'
          : 'A payment verification request is already pending for this course.'
      });
    }

    if (hasBought(req.authUser, course)) {
      return res.status(409).json({ success: false, message: 'Your full course already includes this course.' });
    }

    const price = priceFor(course, couponCode, studentIdentifier);
    if (price.error) return res.status(400).json({ success: false, message: price.error });
    if (price.amount > 0) {
      if (!UTR.test(utrNumber)) {
        return res.status(400).json({ success: false, message: 'Enter the 12-digit UTR number from your payment app.' });
      }
      if (paymentWithUtr(utrNumber)) {
        return res.status(409).json({ success: false, message: 'This UTR number has already been used for a payment.' });
      }
    }

    const enrollment = db.addEnrollment({
      userId: studentIdentifier,
      studentName: studentName || req.authUser.name || '',
      // Always the signed-in account: addEnrollment matches on email, so a
      // client-supplied value could overwrite another student's enrollment.
      studentEmail: req.authUser.email || '',
      studentPhone: studentPhone || '',
      courseId: course.id,
      courseTitle: course.title,
      ...price,
      utrNumber: price.amount > 0 ? utrNumber : '',
      screenshotUrl: screenshotUrl || '',
      status: 'PENDING',
      paymentMethod: price.amount > 0 ? 'UPI_QR' : 'COUPON'
    });

    recordAuditLog({
      action: 'PAYMENT_SUBMITTED',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: enrollment.id,
      details: `${course.title}: ₹${price.amount / 100}${utrNumber ? `, UTR ${utrNumber}` : ''}${price.couponCode ? `, coupon ${price.couponCode}` : ''}`,
    });

    return res.status(201).json({
      success: true,
      message: "Payment receipt submitted successfully. Your enrollment is pending verification.",
      data: enrollmentForViewer(enrollment, req.authUser)
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * PATCH /api/enrollments/:id/status
 * Accepts { status, verifiedBy, notes }
 * Only allows 'APPROVED' or 'REJECTED'
 */
export const updateEnrollmentStatus = (req, res) => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    if (!status || !['APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'APPROVED' or 'REJECTED'"
      });
    }

    // A rejected payment can be approved later, unless its UTR has been used elsewhere since then
    const current = db.getEnrollments().find((e) => e.id === id);
    const claimedBy = status.toUpperCase() === 'APPROVED' && current?.utrNumber && paymentWithUtr(current.utrNumber);
    if (current?.status === 'REJECTED' && claimedBy) {
      return res.status(409).json({ success: false, message: 'This UTR number is already used by another payment.' });
    }

    const updated = db.updateEnrollmentStatus(id, status.toUpperCase(), req.authUser.id, notes);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: `Enrollment with id '${id}' not found`
      });
    }

    recordAuditLog({
      action: `ENROLLMENT_${status.toUpperCase()}`,
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: id,
      details: `${status.toUpperCase()} enrollment ${id} (${updated.courseTitle || ''})`,
    });

    const approved = updated.status === 'APPROVED';
    db.createNotification({
      userId: updated.userId,
      title: approved ? 'Your course is open' : 'Payment not approved',
      message: approved
        ? `Your payment for "${updated.courseTitle}" is approved. You can start learning now.`
        : `Your payment for "${updated.courseTitle}" was not approved.${updated.notes ? ` Reason: ${updated.notes}` : ''}`,
      category: 'system',
      priority: 'high',
      senderName: 'GPA Admissions',
      actionUrl: '/dashboard/student?tab=courses',
    });

    return res.json({
      success: true,
      message: `Enrollment status successfully updated to ${status.toUpperCase()}`,
      data: updated
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/enrollments (legacy direct enrollment)
 */
export const createEnrollment = (req, res) => {
  try {
    const { userId, courseId, status = 'APPROVED' } = req.body;
    if (!userId || !courseId) {
      return res.status(400).json({ success: false, message: "userId and courseId are required" });
    }

    const course = db.getCourseByIdOrSlug(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: "Course not found" });
    }

    const enrollment = db.addEnrollment({
      userId,
      courseId: course.id,
      courseTitle: course.title,
      status,
      paymentMethod: 'DIRECT'
    });

    return res.status(201).json({
      success: true,
      message: "Successfully enrolled in course",
      data: enrollment
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};
