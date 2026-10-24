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
    const { name, phone, avatarUrl } = req.body;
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

export const listUsers = async (req, res) => {
  try {
    const users = await User.find().select('name email phone avatarUrl role isVerified');
    res.json({ success: true, users });
  } catch (error) {
    console.error('Error listing users:', error);
    res.status(500).json({ message: 'Server error listing users' });
  }
};
