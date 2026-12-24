import { Router } from 'express';
import * as testimonialController from '../controllers/testimonial.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();
const adminOnly = [requireAuth, requireRole('admin')];

router.get('/', testimonialController.getTestimonials);
router.post('/', adminOnly, testimonialController.createTestimonial);
router.put('/:id', adminOnly, testimonialController.updateTestimonial);
router.delete('/:id', adminOnly, testimonialController.deleteTestimonial);

export default router;
