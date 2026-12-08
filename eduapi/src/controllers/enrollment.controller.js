import { db } from '../data/dbStore.js';
import { recordAuditLog } from '../middleware/auth.middleware.js';

/**
 * GET /api/enrollments
 * Supports query params: userId, status, courseId
 * Enforces horizontal isolation: students can only read their own enrollments.
 */
export const getEnrollments = (req, res) => {
  try {
    const { userId, status, courseId } = req.query;
    const effectiveUserId =
      req.authUser.role === 'student'
        ? req.authUser.id
        : (userId || undefined);

    const enrollments = db.getEnrollments({
      userId: effectiveUserId,
      status,
      courseId
    });

    return res.json({
      success: true,
      count: enrollments.length,
      data: enrollments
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
      req.authUser.role === 'student'
        ? req.authUser.id
        : (req.query.userId || req.authUser.id);
    const { courseId } = req.query;

    if (!courseId) {
      return res.status(400).json({
        success: false,
        message: "'courseId' query parameter is required"
      });
    }

    const enrollment = db.getEnrollmentByStudentAndCourse(userId, courseId);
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
      enrollment
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * POST /api/enrollments/submit-payment
 * Accepts { userId, studentName, studentEmail, studentPhone, courseId, amount, utrNumber, screenshotUrl }
 * Sets status to "PENDING".
 * Validates required fields (userId or studentEmail, courseId, utrNumber).
 * Returns created enrollment.
 */
export const submitPayment = (req, res) => {
  try {
    const {
      studentName,
      studentEmail,
      studentPhone,
      courseId,
      utrNumber,
      screenshotUrl
    } = req.body;

    const studentIdentifier = req.authUser.id;
    if (!courseId || !utrNumber) {
      return res.status(400).json({
        success: false,
        message: "courseId and utrNumber are required fields"
      });
    }

    const course = db.getCourseByIdOrSlug(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: `Course not found for identifier '${courseId}'`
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

    const enrollment = db.addEnrollment({
      userId: studentIdentifier,
      studentName: studentName || req.authUser.name || '',
      studentEmail: studentEmail || req.authUser.email || '',
      studentPhone: studentPhone || '',
      courseId: course.id,
      courseTitle: course.title,
      amount: course.price || 0,
      utrNumber: String(utrNumber).trim(),
      screenshotUrl: screenshotUrl || '',
      status: 'PENDING',
      paymentMethod: 'UPI_QR'
    });

    recordAuditLog({
      action: 'PAYMENT_SUBMITTED',
      actorId: req.authUser.id,
      actorRole: req.authUser.role,
      targetId: enrollment.id,
      details: `Submitted UTR ${String(utrNumber).trim()} for ${course.title}`,
    });

    return res.status(201).json({
      success: true,
      message: "Payment receipt submitted successfully. Your enrollment is pending verification.",
      data: enrollment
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
