import { db } from '../data/dbStore.js';
import { canStudyCourse } from '../data/courseAccess.js';
import { announcesOwnResult, resultAlertTestId } from '../data/resultAlerts.js';

/** Whether a notification is addressed to this account, or to a visitor when there is none. */
function isAddressedTo(user, n) {
  if (n.targetAudience === 'user') return Boolean(user) && n.userId === user.id;
  if (n.courseId && !(user && canStudyCourse(user, db.getCourseByIdOrSlug(n.courseId)))) return false;
  const testId = resultAlertTestId(n);
  if (testId && !(user && announcesOwnResult(user, n, testId))) return false;
  // Staff pick "students" or "teachers"; accounts have the role "student" or "teacher"
  return n.targetAudience === 'all' || (Boolean(user) && [user.role, `${user.role}s`].includes(n.targetAudience));
}

// An admin also sees what was sent to others, for the Broadcasts log
const visibleTo = (user) => db.getNotifications().filter((n) =>
  isAddressedTo(user, n) || (user?.role === 'admin' && n.targetAudience !== 'user'));

export const getNotifications = async (req, res) => {
  try {
    const { category, mine } = req.query;
    const user = req.authUser;
    const data = visibleTo(user)
      .filter((n) => mine !== '1' || isAddressedTo(user, n))
      .filter((n) => !category || category === 'all' || n.category === category)
      // Who else has read it is nobody's business
      .map((n) => ({ ...n, readBy: user && n.readBy?.includes(user.id) ? [user.id] : [] }));
    const unreadCount = data.filter((n) => n.readBy.length === 0).length;

    res.json({ success: true, count: data.length, unreadCount, data });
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
      senderName,
      priority,
      actionUrl,
      courseId
    } = req.body;

    if (!title || !message) {
      return res.status(400).json({
        success: false,
        message: 'Title and message are required for notification'
      });
    }
    if (typeof title !== 'string' || typeof message !== 'string') {
      return res.status(400).json({ success: false, message: 'Title and message must be text' });
    }

    const created = db.createNotification({
      title,
      message,
      category: category || 'classes',
      targetAudience: targetAudience || 'all',
      senderRole: req.authUser.role,
      senderName: senderName || 'GPA Official',
      priority: priority || 'normal',
      actionUrl: actionUrl || '/courses',
      courseId: courseId || null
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
    const updated = visibleTo(req.authUser).some((n) => n.id === id) && db.markNotificationRead(id, req.authUser.id);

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
    const count = db.markAllNotificationsRead(req.authUser.id, visibleTo(req.authUser).map((n) => n.id));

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
