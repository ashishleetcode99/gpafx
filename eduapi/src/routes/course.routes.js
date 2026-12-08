import { Router } from 'express';
import * as courseController from '../controllers/course.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', courseController.getCourses);
router.get('/:idOrSlug', courseController.getCourseByIdOrSlug);
router.post('/', requireAuth, requireRole('admin', 'teacher'), courseController.createCourse);
router.put('/:id', requireAuth, requireRole('admin', 'teacher'), courseController.updateCourse);
router.delete('/:id', requireAuth, requireRole('admin'), courseController.deleteCourse);

export default router;
