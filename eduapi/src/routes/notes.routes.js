import { Router } from 'express';
import * as notesController from '../controllers/notes.controller.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/', optionalAuth, notesController.getNotes);
router.post('/', requireAuth, requireRole('teacher', 'admin'), notesController.createNote);
router.delete('/:id', requireAuth, requireRole('teacher', 'admin'), notesController.deleteNote);

export default router;
