import { db } from '../data/dbStore.js';

/**
 * GET /api/enrollments
 * Supports query params: userId, status, courseId
 */
export const getEnrollments = (req, res) => {
  try {
    const { userId, status, courseId } = req.query;
    const headerUserId = req.headers['x-user-id'];

    const enrollments = db.getEnrollments({
      userId: userId || headerUserId,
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
    const userId = req.query.userId || req.headers['x-user-id'];
    const { courseId } = req.query;

    if (!userId || !courseId) {
      return res.status(400).json({
        success: false,
        message: "Both 'userId' and 'courseId' query parameters are required"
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
      userId,
      studentName,
      studentEmail,
      studentPhone,
      courseId,
      amount,
      utrNumber,
      screenshotUrl
    } = req.body;

    const studentIdentifier = userId || studentEmail;
    if (!studentIdentifier || !courseId || !utrNumber) {
      return res.status(400).json({
        success: false,
        message: "studentEmail/userId, courseId, and utrNumber are required fields"
      });
    }

    const course = db.getCourseByIdOrSlug(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        message: `Course not found for identifier '${courseId}'`
      });
    }

    const enrollment = db.addEnrollment({
      userId: studentIdentifier,
      studentName: studentName || '',
      studentEmail: studentEmail || (studentIdentifier.includes('@') ? studentIdentifier : ''),
      studentPhone: studentPhone || '',
      courseId: course.id,
      courseTitle: course.title,
      amount: typeof amount === 'number' ? amount : (course.price || 0),
      utrNumber: String(utrNumber).trim(),
      screenshotUrl: screenshotUrl || '',
      status: 'PENDING',
      paymentMethod: 'UPI_QR'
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
    const { status, verifiedBy, notes } = req.body;

    if (!status || !['APPROVED', 'REJECTED'].includes(status.toUpperCase())) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'APPROVED' or 'REJECTED'"
      });
    }

    const updated = db.updateEnrollmentStatus(id, status.toUpperCase(), verifiedBy, notes);
    if (!updated) {
      return res.status(404).json({
        success: false,
        message: `Enrollment with id '${id}' not found`
      });
    }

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
