import mongoose from 'mongoose';
import User from '../models/User.js';

export const authMiddleware = async (req, res, next) => {
  try {
    let userId = null;

    // Check Authorization header: "Bearer <tokenOrId>"
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      if (token && mongoose.Types.ObjectId.isValid(token)) {
        userId = token;
      }
    }

    // Also support X-User-Id header for flexible authentication integration
    if (!userId && req.headers['x-user-id']) {
      const customId = req.headers['x-user-id'];
      if (customId && customId !== 'undefined' && mongoose.Types.ObjectId.isValid(customId)) {
        userId = customId;
      }
    }

    if (!userId) {
      // Find the first business user as a fallback requester if none passed,
      // ensuring testing works out of the box before auth module integration
      const defaultUser = await User.findOne({ role: 'business' }) || await User.findOne();
      if (defaultUser) {
        req.user = defaultUser;
        return next();
      }
      return res.status(401).json({ message: 'Authentication required. No user found.' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(401).json({ message: 'User not found or session expired.' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(500).json({ message: 'Server error during authentication', error: error.message });
  }
};
