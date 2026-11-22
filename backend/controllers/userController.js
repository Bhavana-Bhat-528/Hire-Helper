import User from '../models/User.js';
import Task from '../models/Task.js';

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const tasksCount = await Task.countDocuments({ postedBy: user._id });
    const activeTasksCount = await Task.countDocuments({
      postedBy: user._id,
      status: { $in: ['Open', 'In Progress'] },
    });
    const completedTasksCount = await Task.countDocuments({
      postedBy: user._id,
      status: 'Completed',
    });

    res.json({
      success: true,
      user,
      stats: {
        totalRequests: tasksCount,
        activeRequests: activeTasksCount,
        completedRequests: completedTasksCount,
      },
    });
  } catch (error) {
    console.error('Error getting profile:', error);
    res.status(500).json({ message: 'Server error while fetching profile' });
  }
};

export const updateMe = async (req, res) => {
  try {
    const { name, phone, avatarUrl, location, notificationPreferences } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (name && name.trim()) {
      user.name = name.trim();
    }

    if (phone !== undefined) {
      if (phone && !/^\+?[1-9]\d{7,14}$/.test(phone.trim())) {
        return res.status(400).json({ message: 'Please provide a valid phone number format (e.g. +1234567890)' });
      }
      user.phone = phone ? phone.trim() : undefined;
    }

    if (avatarUrl !== undefined) {
      user.avatarUrl = (avatarUrl || '').trim();
    }

    if (location !== undefined) {
      user.location = (location || '').trim();
    }

    if (notificationPreferences && typeof notificationPreferences === 'object') {
      const currentPrefs = user.notificationPreferences || { inApp: true, email: true };
      user.notificationPreferences = {
        inApp: notificationPreferences.inApp !== undefined ? Boolean(notificationPreferences.inApp) : currentPrefs.inApp,
        email: notificationPreferences.email !== undefined ? Boolean(notificationPreferences.email) : currentPrefs.email,
      };
      // Keep workerSettings in sync if applicable
      if (user.workerSettings) {
        user.workerSettings.notifications = user.workerSettings.notifications || {};
        user.workerSettings.notifications.inApp = user.notificationPreferences.inApp;
        user.workerSettings.notifications.email = user.notificationPreferences.email;
        user.markModified('workerSettings');
      }
      user.markModified('notificationPreferences');
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully',
      user,
    });
  } catch (error) {
    console.error('Error updating user profile:', error);
    res.status(500).json({ message: error.message || 'Server error while updating profile' });
  }
};

export const uploadAvatar = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an image file to upload.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    let avatarUrl = '';
    let provider = 'local';

    const { isCloudinaryConfigured, uploadImageStream, saveLocallyFallback } = await import('../config/cloudinary.js');

    if (isCloudinaryConfigured()) {
      try {
        const result = await uploadImageStream(req.file.buffer, 'hire-helper/avatars');
        avatarUrl = result.secure_url;
        provider = 'cloudinary';
      } catch (err) {
        console.warn('Cloudinary upload failed for avatar, using local fallback:', err.message);
        avatarUrl = await saveLocallyFallback(req.file.buffer, req.file.originalname, 'avatar');
      }
    } else {
      avatarUrl = await saveLocallyFallback(req.file.buffer, req.file.originalname, 'avatar');
    }

    user.avatarUrl = avatarUrl;
    await user.save();

    res.json({
      success: true,
      message: 'Avatar updated successfully',
      avatarUrl,
      provider,
      user,
    });
  } catch (error) {
    console.error('Error uploading avatar:', error);
    res.status(500).json({ message: error.message || 'Server error while uploading avatar' });
  }
};

export const listUsers = async (req, res) => {
  try {
    const users = await User.find().select('name email phone avatarUrl role isVerified');
    res.json({ success: true, users });
  } catch (error) {
    console.error('Error listing users:', error);
    res.status(500).json({ message: 'Server error listing users' });
  }
};
