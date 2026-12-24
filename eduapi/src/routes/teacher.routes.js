import { Router } from 'express';
import * as teacherController from '../controllers/teacher.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/videos', optionalAuth, teacherController.getVideos);
router.post('/videos', requireAuth, requireRole('teacher', 'admin'), teacherController.createVideo);
router.get('/submissions', requireAuth, requireRole('teacher', 'admin'), teacherController.getSubmissions);
router.get('/question-bank', requireAuth, requireRole('teacher', 'admin'), teacherController.getQuestionBank);
router.post('/question-bank', requireAuth, requireRole('teacher', 'admin'), teacherController.addQuestionBankItems);
router.delete('/question-bank/:questionId', requireAuth, requireRole('teacher', 'admin'), teacherController.deleteQuestionBankItem);

export default router;
