import { Router } from 'express';
import * as mockTestController from '../controllers/mockTest.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', mockTestController.getMockTests);
router.post('/', requireAuth, requireRole('teacher', 'admin'), mockTestController.createMockTest);
router.get('/history/:studentId', requireAuth, mockTestController.getStudentHistory);
router.get('/:id', mockTestController.getMockTestById);
router.post('/:id/submit', requireAuth, mockTestController.submitMockTest);
router.get('/:id/result', requireAuth, mockTestController.getMockTestResult);
router.patch('/:id/release-results', requireAuth, requireRole('teacher', 'admin'), mockTestController.toggleResultsRelease);
router.get('/:id/participants', requireAuth, requireRole('teacher', 'admin'), mockTestController.getTestParticipants);
router.get('/:id/submissions', requireAuth, requireRole('teacher', 'admin'), mockTestController.getTestParticipants);

export default router;
