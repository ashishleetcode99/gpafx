import { Router } from 'express';
import * as settingsController from '../controllers/settings.controller.js';

const router = Router();

router.get('/marquee', settingsController.getMarquee);
router.post('/marquee', settingsController.setMarquee);
router.get('/categories', settingsController.getCategories);
router.post('/categories', settingsController.setCategories);

// UPI & QR Payment Settings
router.get('/payment', settingsController.getPaymentSettings);
router.post('/payment', settingsController.updatePaymentSettings);
router.put('/payment', settingsController.updatePaymentSettings);

export default router;
