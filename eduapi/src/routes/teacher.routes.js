import { Router } from 'express';
import * as teacherController from '../controllers/teacher.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/videos', teacherController.getVideos);
router.post('/videos', requireAuth, requireRole('teacher', 'admin'), teacherController.createVideo);
router.get('/submissions', requireAuth, requireRole('teacher', 'admin'), teacherController.getSubmissions);

export default router;
