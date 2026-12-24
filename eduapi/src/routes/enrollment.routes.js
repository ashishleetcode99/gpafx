import { Router } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

// Order matters: specific paths before parameterized paths
router.get('/', requireAuth, enrollmentController.getEnrollments);
router.get('/status', requireAuth, enrollmentController.getEnrollmentStatus);
router.post('/submit-payment', requireAuth, enrollmentController.submitPayment);
router.post('/', requireAuth, requireRole('admin'), enrollmentController.createEnrollment);
router.patch('/:id/status', requireAuth, requireRole('admin'), enrollmentController.updateEnrollmentStatus);

export default router;
