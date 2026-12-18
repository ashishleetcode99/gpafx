import { Router } from 'express';
import * as settingsController from '../controllers/settings.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

router.get('/marquee', settingsController.getMarquee);
router.post('/marquee', requireAuth, requireRole('admin'), settingsController.setMarquee);
router.get('/categories', settingsController.getCategories);
router.post('/categories', requireAuth, requireRole('admin'), settingsController.setCategories);

// UPI & QR Payment Settings
router.get('/payment', settingsController.getPaymentSettings);
router.post('/payment', requireAuth, requireRole('admin'), settingsController.updatePaymentSettings);
router.put('/payment', requireAuth, requireRole('admin'), settingsController.updatePaymentSettings);

// Exam & Result Release Permissions (Admin-only toggle, readable by authenticated staff/admin)
router.get('/exam', requireAuth, settingsController.getExamSettings);
router.put('/exam', requireAuth, requireRole('admin'), settingsController.updateExamSettings);

export default router;
