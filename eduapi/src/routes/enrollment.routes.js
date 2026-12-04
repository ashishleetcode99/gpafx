import { Router } from 'express';
import * as enrollmentController from '../controllers/enrollment.controller.js';

const router = Router();

// Order matters: specific paths before parameterized paths
router.get('/', enrollmentController.getEnrollments);
router.get('/status', enrollmentController.getEnrollmentStatus);
router.post('/submit-payment', enrollmentController.submitPayment);
router.post('/', enrollmentController.createEnrollment);
router.patch('/:id/status', enrollmentController.updateEnrollmentStatus);

export default router;
