import { Router } from 'express';
import * as careersController from '../controllers/careers.controller.js';
import { createRateLimiter, requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

const rateLimitApply = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 20,
  keyPrefix: 'careers',
  message: 'Too many applications were sent just now. Please try again in a few minutes.',
});

router.post('/', rateLimitApply, careersController.submitApplication);
router.get('/', requireAuth, requireRole('admin'), careersController.getApplications);
router.get('/:id/resume', requireAuth, requireRole('admin'), careersController.downloadResume);

export default router;
