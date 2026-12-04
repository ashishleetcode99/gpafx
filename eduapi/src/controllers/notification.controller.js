import { db } from '../data/dbStore.js';

export const getNotifications = async (req, res) => {
  try {
    const { role = 'all', userId, category } = req.query;
    const notifications = db.getNotifications({ role, userId, category });
    
    // Calculate unread count specifically for this user
    const unreadCount = notifications.filter(n => {
      if (!userId) return !n.readBy || n.readBy.length === 0;
      return !n.readBy || !n.readBy.includes(userId);
    }).length;

    res.json({
      success: true,
      count: notifications.length,
      unreadCount,
      data: notifications
    });
  } catch (error) {
    console.error('getNotifications error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const createNotification = async (req, res) => {
  try {
    const {
      title,
      message,
      category,
      targetAudience,
      senderRole,
      senderName,
      priority,
      actionUrl
    } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Title and message are required for notification'
      });
    }

    const created = db.createNotification({
      title,
      message,
      category: category || 'classes',
      targetAudience: targetAudience || 'all',
      senderRole: senderRole || 'admin',
      senderName: senderName || 'GPA Official',
      priority: priority || 'normal',
      actionUrl: actionUrl || '/courses'
    });

    res.status(201).json({
      success: true,
      message: 'Notification broadcasted successfully',
      data: created
    });
  } catch (error) {
    console.error('createNotification error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const { userId } = req.body;
    const updated = db.markNotificationRead(id, userId);

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.json({
      success: true,
      message: 'Notification marked as read',
      data: updated
    });
  } catch (error) {
    console.error('markNotificationRead error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    const { userId, role } = req.body;
    const count = db.markAllNotificationsRead(userId, role);

    res.json({
      success: true,
      message: `${count} notifications marked as read`,
      updatedCount: count
    });
  } catch (error) {
    console.error('markAllNotificationsRead error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = db.deleteNotification(id);

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    res.json({
      success: true,
      message: 'Notification deleted successfully'
    });
  } catch (error) {
    console.error('deleteNotification error:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};
