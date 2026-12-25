import { Router } from 'express';
import * as mockTestController from '../controllers/mockTest.controller.js';
import { requireAuth, optionalAuth, requireRole, rateLimitTestRead, rateLimitTestSync, rateLimitTestSubmit } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', optionalAuth, rateLimitTestRead, mockTestController.getMockTests);
router.post('/', requireAuth, requireRole('teacher', 'admin'), mockTestController.createMockTest);
router.get('/history/:studentId', requireAuth, rateLimitTestRead, mockTestController.getStudentHistory);
router.get('/:id', optionalAuth, rateLimitTestRead, mockTestController.getMockTestById);
router.put('/:id', requireAuth, requireRole('teacher', 'admin'), mockTestController.updateMockTest);
router.post('/:id/start', requireAuth, rateLimitTestRead, mockTestController.startExam);
router.get('/:id/session', requireAuth, rateLimitTestRead, mockTestController.getExamSession);
router.post('/:id/session/sync', requireAuth, rateLimitTestSync, mockTestController.syncExamSession);
router.post('/:id/submit', requireAuth, rateLimitTestSubmit, mockTestController.submitMockTest);
router.get('/:id/result', requireAuth, rateLimitTestRead, mockTestController.getMockTestResult);
router.patch('/:id/release-results', requireAuth, requireRole('teacher', 'admin'), mockTestController.toggleResultsRelease);
router.delete('/attempts/:attemptId', requireAuth, requireRole('admin'), mockTestController.deleteTestAttempt);
router.get('/:id/participants', requireAuth, requireRole('teacher', 'admin'), mockTestController.getTestParticipants);
router.get('/:id/submissions', requireAuth, requireRole('teacher', 'admin'), mockTestController.getTestParticipants);

export default router;
