import express from 'express';
import {
  getNotifications,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification
} from '../controllers/notification.controller.js';
import { requireAuth, requireRole, optionalAuth } from '../middleware/auth.middleware.js';

const router = express.Router();

router.get('/', optionalAuth, getNotifications);
router.post('/', requireAuth, requireRole('admin', 'teacher'), createNotification);
router.patch('/read-all', requireAuth, markAllNotificationsRead);
router.patch('/:id/read', requireAuth, markNotificationRead);
router.delete('/:id', requireAuth, requireRole('admin'), deleteNotification);

export default router;
