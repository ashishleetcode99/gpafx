import { Router } from 'express';
import * as authController from '../controllers/auth.controller.js';
import { requireAuth, requireRole, rateLimitAuth } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/login', rateLimitAuth, authController.login);
router.post('/register', rateLimitAuth, authController.register);
router.post('/logout', requireAuth, authController.logout);
router.post('/change-password', requireAuth, authController.changePassword);
router.post('/send-otp', rateLimitAuth, authController.sendOtp);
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
