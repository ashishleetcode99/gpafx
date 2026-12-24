import { Router } from 'express';
import * as contactController from '../controllers/contact.controller.js';
import { createRateLimiter, requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

const rateLimitContact = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 30,
  keyPrefix: 'contact',
  message: 'Too many messages were sent just now. Please try again in a few minutes.',
});

router.post('/', rateLimitContact, contactController.submitContact);
router.get('/', requireAuth, requireRole('admin'), contactController.getContactSubmissions);

export default router;
