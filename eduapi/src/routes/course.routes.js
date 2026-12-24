import { Router } from 'express';
import * as courseController from '../controllers/course.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', optionalAuth, courseController.getCourses);
// Fixed paths before '/:idOrSlug'
router.get('/mine', requireAuth, requireRole('admin', 'teacher'), courseController.getMyCourses);
router.get('/approvals', requireAuth, requireRole('admin'), courseController.getApprovals);
router.get('/:idOrSlug', optionalAuth, courseController.getCourseByIdOrSlug);
router.get('/:id/photo', courseController.getCoursePhoto);
router.get('/:id/preview', requireAuth, requireRole('admin', 'teacher'), courseController.previewCourse);
router.post('/', requireAuth, requireRole('admin', 'teacher'), courseController.createCourse);
router.put('/:id', requireAuth, requireRole('admin', 'teacher'), courseController.updateCourse);
router.put('/:id/lectures', requireAuth, requireRole('admin', 'teacher'), courseController.updateLectures);
router.post('/:id/submit', requireAuth, requireRole('teacher'), courseController.submitForApproval);
router.post('/:id/review', requireAuth, requireRole('admin'), courseController.reviewCourse);
router.delete('/:id', requireAuth, requireRole('admin'), courseController.deleteCourse);

export default router;
