import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth, requireRole, rateLimitAuth, createRateLimiter } from '../middleware/auth.middleware.js';

const router = Router();

// Stops one visitor from using up the daily email quota. High enough for a classroom on one connection.
const rateLimitCodes = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 100,
  keyPrefix: 'codes',
  message: 'Too many codes were requested just now. Please try again later.',
});

router.post('/login', rateLimitAuth, authController.login);
router.post('/register', rateLimitAuth, rateLimitCodes, authController.register);
// No per-email limit needed: a code stops working after a few wrong tries
router.post('/register/verify', authController.verifyRegistration);
router.post('/logout', requireAuth, authController.logout);
router.post('/change-password', requireAuth, authController.changePassword);
router.post('/send-otp', rateLimitAuth, rateLimitCodes, authController.sendOtp);
router.post('/verify-otp', rateLimitAuth, authController.verifyOtp);
router.post('/reset-password', rateLimitAuth, authController.resetPassword);
router.get('/me', requireAuth, authController.getMe);

// Admin-only user & audit management
router.get('/users', requireAuth, requireRole('admin'), authController.getAllUsers);
router.post('/users', requireAuth, requireRole('admin'), authController.createStaffUser);
router.put('/users/:id/ban', requireAuth, requireRole('admin'), authController.banUser);
router.patch('/users/:id/role', requireAuth, requireRole('admin'), authController.updateUserRole);
router.put('/users/:id/profile', requireAuth, authController.updateProfile);
router.get('/audit-logs', requireAuth, requireRole('admin'), authController.getAuditLogs);

export default router;
