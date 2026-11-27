import Notification from '../models/Notification.js';
import { decryptOtpFromNotification } from '../utils/jobOtp.js';

export const getMyNotifications = async (req, res) => {
  try {
    const limit = req.query.limit ? parseInt(req.query.limit) : 50;
    const query = { user: req.user._id };

    if (req.query.isRead === 'true') {
      query.isRead = true;
    } else if (req.query.isRead === 'false') {
      query.isRead = false;
    }

    const rawNotifications = await Notification.find(query)
      .select('+otpCiphertext')
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('relatedTask', 'title status verification.stage')
      .populate('relatedRequest', 'status requestType proposedPrice');

    const now = Date.now();
    const notifications = rawNotifications.map((doc) => {
      const obj = doc.toJSON();
      const ciphertext = doc.otpCiphertext;
      delete obj.otpCiphertext;

      const isActiveOtp =
        ciphertext &&
        obj.otpExpiresAt &&
        new Date(obj.otpExpiresAt).getTime() > now;

      if (isActiveOtp) {
        obj.otpCode = decryptOtpFromNotification(ciphertext);
      } else if (obj.otpStage) {
        obj.otpExpiredOrUsed = true;
      }
      return obj;
    });

    const unreadCount = await Notification.countDocuments({
      user: req.user._id,
      isRead: false,
    });

    res.json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Server error while fetching notifications' });
  }
};

export const markNotificationRead = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();

    res.json({ success: true, notification });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ message: 'Server error while updating notification' });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.json({ success: true, message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Error marking all notifications as read:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

export const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found' });
    }

    res.json({ success: true, message: 'Notification deleted' });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ message: 'Server error while deleting notification' });
  }
};

export const clearAllNotifications = async (req, res) => {
  try {
    await Notification.deleteMany({ user: req.user._id });
    res.json({ success: true, message: 'All notifications cleared' });
  } catch (error) {
    console.error('Error clearing notifications:', error);
    res.status(500).json({ message: 'Server error while clearing notifications' });
  }
};
