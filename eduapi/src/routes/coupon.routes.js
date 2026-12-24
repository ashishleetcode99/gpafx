import { Router } from 'express';
import * as couponController from '../controllers/coupon.controller.js';
import { createRateLimiter, requireAuth, requireRole } from '../middleware/auth.middleware.js';

const router = Router();

// Slows down anyone guessing codes
const limitChecks = createRateLimiter({ max: 15, keyPrefix: 'coupon', message: 'Too many tries. Please wait a minute.' });

router.post('/check', requireAuth, limitChecks, couponController.checkCoupon);
router.get('/', requireAuth, requireRole('admin'), couponController.getCoupons);
router.post('/', requireAuth, requireRole('admin'), couponController.createCoupon);
router.patch('/:id', requireAuth, requireRole('admin'), couponController.setCouponActive);

export default router;
