import mongoose from 'mongoose';
import User from '../models/User.js';
import Task from '../models/Task.js';
import { getWorkerReviewsPaginated } from '../utils/reviewStats.js';

const ALLOWED_SKILLS = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];
const PROFILE_FIELDS = new Set([
  'professionalTitle',
  'bio',
  'skills',
  'experienceYears',
  'city',
  'state',
  'serviceAreas',
  'startingRate',
  'rateType',
  'languages',
  'isAvailable',
]);
const TOP_LEVEL_FIELDS = new Set(['name', 'phone', 'workerProfile']);

class ProfileInputError extends Error {}

function assertAllowedKeys(value, allowed, label) {
  const unexpected = Object.keys(value).filter((key) => !allowed.has(key));
  if (unexpected.length) {
    throw new ProfileInputError(`Unsupported ${label} field: ${unexpected[0]}.`);
  }
}

function cleanText(value, label, maxLength, { allowEmpty = true } = {}) {
  if (typeof value !== 'string') {
    throw new ProfileInputError(`${label} must be text.`);
  }
  const text = value.trim();
  if ((!allowEmpty && !text) || text.length > maxLength) {
    throw new ProfileInputError(`${label} must be ${allowEmpty ? 'at most' : 'between 1 and'} ${maxLength} characters.`);
  }
  return text;
}

function cleanList(value, label, maxItems, maxLength, allowedValues) {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new ProfileInputError(`${label} must be a list with no more than ${maxItems} entries.`);
  }
  const items = value.map((item) => cleanText(item, label, maxLength, { allowEmpty: false }));
  const seen = new Set();
  for (const item of items) {
    const key = item.toLowerCase();
    if (seen.has(key)) {
      throw new ProfileInputError(`${label} cannot contain duplicates.`);
    }
    if (allowedValues && !allowedValues.includes(item)) {
      throw new ProfileInputError(`${item} is not a supported skill.`);
    }
    seen.add(key);
  }
  return items;
}

function validatedProfileUpdate(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new ProfileInputError('workerProfile must be an object.');
  }
  assertAllowedKeys(value, PROFILE_FIELDS, 'worker profile');

  const update = {};
  for (const [key, fieldValue] of Object.entries(value)) {
    switch (key) {
      case 'professionalTitle':
        update[key] = cleanText(fieldValue, 'Professional title', 100);
        break;
      case 'bio':
        update[key] = cleanText(fieldValue, 'About me', 1000);
        break;
      case 'skills':
        update[key] = cleanList(fieldValue, 'Skills', 7, 40, ALLOWED_SKILLS);
        break;
      case 'experienceYears': {
        const years = Number(fieldValue);
        if (fieldValue === '' || !Number.isFinite(years) || years < 0 || years > 60) {
          throw new ProfileInputError('Experience must be a number from 0 to 60.');
        }
        update[key] = years;
        break;
      }
      case 'city':
      case 'state':
        update[key] = cleanText(fieldValue, key === 'city' ? 'City' : 'State', 80);
        break;
      case 'serviceAreas':
        update[key] = cleanList(fieldValue, 'Service areas', 20, 80);
        break;
      case 'startingRate':
        if (fieldValue === '' || fieldValue === null) {
          update[key] = null;
        } else {
          const rate = Number(fieldValue);
          if (!Number.isFinite(rate) || rate < 0 || rate > 1000000) {
            throw new ProfileInputError('Starting rate must be between 0 and 1,000,000.');
          }
          update[key] = rate;
        }
        break;
      case 'rateType':
        if (!['', 'hourly', 'per_service'].includes(fieldValue)) {
          throw new ProfileInputError('Rate type must be hourly or per service.');
        }
        update[key] = fieldValue;
        break;
      case 'languages':
        update[key] = cleanList(fieldValue, 'Languages', 20, 40);
        break;
      case 'isAvailable':
        if (typeof fieldValue !== 'boolean') {
          throw new ProfileInputError('Availability must be true or false.');
        }
        update[key] = fieldValue;
        break;
      default:
        throw new ProfileInputError(`Unsupported worker profile field: ${key}.`);
    }
  }
  return update;
}

function getCompleteness(user) {
  const profile = user.workerProfile || {};
  const checks = [
    Boolean(user.avatarUrl),
    Boolean(profile.professionalTitle),
    profile.skills?.length > 0,
    Boolean(profile.bio),
    Number.isFinite(profile.experienceYears),
    Boolean(profile.city && profile.state),
    Number.isFinite(profile.startingRate) && profile.startingRate >= 0,
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

async function getProfilePayload(user) {
  const [completedJobs, activeJobs] = await Promise.all([
    Task.countDocuments({ assignedTo: user._id, status: 'Completed' }),
    Task.countDocuments({ assignedTo: user._id, status: 'In Progress' }),
  ]);
  return {
    success: true,
    user: user.toJSON(),
    stats: { completedJobs, activeJobs },
    completeness: getCompleteness(user),
  };
}

async function requireWorker(req, res) {
  const user = await User.findById(req.userId);
  if (!user) {
    res.status(401).json({ message: 'Authentication required. Worker account not found.' });
    return null;
  }
  if (user.role !== 'jobseeker') {
    res.status(403).json({ message: 'Only skilled workers can access this profile.' });
    return null;
  }
  return user;
}

async function saveImage(file, folder, prefix) {
  const { isCloudinaryConfigured, uploadImageStream, saveLocallyFallback } = await import('../config/cloudinary.js');
  if (isCloudinaryConfigured()) {
    try {
      const result = await uploadImageStream(file.buffer, folder);
      return { url: result.secure_url, provider: 'cloudinary' };
    } catch (error) {
      console.error(`Cloudinary upload failed for ${prefix}:`, error);
    }
  }
  return {
    url: await saveLocallyFallback(file.buffer, file.originalname, prefix),
    provider: 'local',
  };
}

const DEFAULT_WORKER_SETTINGS = {
  notifications: {
    directJobRequests: true,
    applicationUpdates: true,
    taskReminders: false,
    inApp: true,
    email: true,
  },
  jobPreferences: {
    preferredCategories: [],
    preferredLocations: [],
    minimumBudget: 0,
  },
  privacy: {
    profileVisibility: 'public',
  },
  appearance: {
    theme: 'system',
  },
};

const SETTINGS_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Carpentry',
  'Painting',
  'Home Repair',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

function normalizeStringArray(value, maxItems = 20, maxLength = 80) {
  if (!Array.isArray(value)) {
    return [];
  }
  const unique = [];
  const seen = new Set();
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || trimmed.length > maxLength || seen.has(trimmed.toLowerCase())) continue;
    unique.push(trimmed);
    seen.add(trimmed.toLowerCase());
    if (unique.length >= maxItems) break;
  }
  return unique;
}

function normalizeWorkerSettings(rawSettings = {}) {
  const raw = rawSettings && typeof rawSettings.toObject === 'function'
    ? rawSettings.toObject()
    : (rawSettings && rawSettings._doc ? rawSettings._doc : rawSettings) || {};

  const rawNotifications = raw.notifications && typeof raw.notifications.toObject === 'function'
    ? raw.notifications.toObject()
    : raw.notifications || {};

  const rawJobPreferences = raw.jobPreferences && typeof raw.jobPreferences.toObject === 'function'
    ? raw.jobPreferences.toObject()
    : raw.jobPreferences || {};

  const rawPrivacy = raw.privacy && typeof raw.privacy.toObject === 'function'
    ? raw.privacy.toObject()
    : raw.privacy || {};

  const rawAppearance = raw.appearance && typeof raw.appearance.toObject === 'function'
    ? raw.appearance.toObject()
    : raw.appearance || {};

  const notifications = {
    ...DEFAULT_WORKER_SETTINGS.notifications,
    ...rawNotifications,
  };
  const jobPreferences = {
    ...DEFAULT_WORKER_SETTINGS.jobPreferences,
    ...rawJobPreferences,
  };
  const privacy = {
    ...DEFAULT_WORKER_SETTINGS.privacy,
    ...rawPrivacy,
  };
  const appearance = {
    ...DEFAULT_WORKER_SETTINGS.appearance,
    ...rawAppearance,
  };
  return {
    notifications: {
      directJobRequests: Boolean(notifications.directJobRequests),
      applicationUpdates: Boolean(notifications.applicationUpdates),
      taskReminders: Boolean(notifications.taskReminders),
      inApp: notifications.inApp !== false,
      email: notifications.email !== false,
    },
    jobPreferences: {
      preferredCategories: normalizeStringArray(jobPreferences.preferredCategories, 20, 80).filter((item) =>
        SETTINGS_CATEGORIES.includes(item)
      ),
      preferredLocations: normalizeStringArray(jobPreferences.preferredLocations, 20, 120),
      minimumBudget: Number.isFinite(Number(jobPreferences.minimumBudget)) && Number(jobPreferences.minimumBudget) >= 0
        ? Number(jobPreferences.minimumBudget)
        : 0,
    },
    privacy: {
      profileVisibility: privacy.profileVisibility === 'private' ? 'private' : 'public',
    },
    appearance: {
      theme: ['light', 'dark', 'system'].includes(appearance.theme) ? appearance.theme : 'system',
    },
  };
}

function buildSettingsPayload(user) {
  return {
    settings: normalizeWorkerSettings(user.workerSettings || {}),
    availability: user.workerProfile?.isAvailable !== false,
    account: {
      name: user.name,
      email: user.email,
      role: user.role,
      isVerified: Boolean(user.isVerified),
    },
  };
}

function sanitizeWorkerSettings(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new ProfileInputError('Worker settings must be sent as an object.');
  }

  const allowedTopLevel = new Set(['notifications', 'jobPreferences', 'privacy', 'appearance', 'availability']);
  assertAllowedKeys(payload, allowedTopLevel, 'worker settings');

  const sanitized = {};

  if ('notifications' in payload) {
    const notifications = payload.notifications;
    if (!notifications || typeof notifications !== 'object' || Array.isArray(notifications)) {
      throw new ProfileInputError('Notification settings must be an object.');
    }
    assertAllowedKeys(notifications, new Set(['directJobRequests', 'applicationUpdates', 'taskReminders', 'inApp', 'email']), 'notification settings');
    sanitized.notifications = {};
    const allowedNotifications = ['directJobRequests', 'applicationUpdates', 'taskReminders', 'inApp', 'email'];
    for (const key of allowedNotifications) {
      if (key in notifications) {
        if (typeof notifications[key] !== 'boolean') {
          throw new ProfileInputError(`${key} must be true or false.`);
        }
        sanitized.notifications[key] = notifications[key];
      }
    }
  }

  if ('jobPreferences' in payload) {
    const jobPreferences = payload.jobPreferences;
    if (!jobPreferences || typeof jobPreferences !== 'object' || Array.isArray(jobPreferences)) {
      throw new ProfileInputError('Job preferences must be an object.');
    }
    assertAllowedKeys(jobPreferences, new Set(['preferredCategories', 'preferredLocations', 'minimumBudget']), 'job preferences');
    sanitized.jobPreferences = {};

    if ('preferredCategories' in jobPreferences) {
      if (!Array.isArray(jobPreferences.preferredCategories)) {
        throw new ProfileInputError('Preferred categories must be a list.');
      }
      const categories = normalizeStringArray(jobPreferences.preferredCategories, 20, 80).filter((item) =>
        SETTINGS_CATEGORIES.includes(item)
      );
      sanitized.jobPreferences.preferredCategories = categories;
    }

    if ('preferredLocations' in jobPreferences) {
      if (!Array.isArray(jobPreferences.preferredLocations)) {
        throw new ProfileInputError('Preferred locations must be a list.');
      }
      sanitized.jobPreferences.preferredLocations = normalizeStringArray(jobPreferences.preferredLocations, 20, 120);
    }

    if ('minimumBudget' in jobPreferences) {
      const budgetValue = Number(jobPreferences.minimumBudget);
      if (!Number.isFinite(budgetValue) || budgetValue < 0) {
        throw new ProfileInputError('Minimum expected budget must be a non-negative number.');
      }
      sanitized.jobPreferences.minimumBudget = budgetValue;
    }
  }

  if ('privacy' in payload) {
    const privacy = payload.privacy;
    if (!privacy || typeof privacy !== 'object' || Array.isArray(privacy)) {
      throw new ProfileInputError('Privacy settings must be an object.');
    }
    assertAllowedKeys(privacy, new Set(['profileVisibility']), 'privacy settings');
    sanitized.privacy = {};
    if ('profileVisibility' in privacy) {
      if (!['public', 'private'].includes(privacy.profileVisibility)) {
        throw new ProfileInputError('Profile visibility must be public or private.');
      }
      sanitized.privacy.profileVisibility = privacy.profileVisibility;
    }
  }

  if ('appearance' in payload) {
    const appearance = payload.appearance;
    if (!appearance || typeof appearance !== 'object' || Array.isArray(appearance)) {
      throw new ProfileInputError('Appearance settings must be an object.');
    }
    assertAllowedKeys(appearance, new Set(['theme']), 'appearance settings');
    sanitized.appearance = {};
    if ('theme' in appearance) {
      if (!['light', 'dark', 'system'].includes(appearance.theme)) {
        throw new ProfileInputError('Theme must be light, dark or system.');
      }
      sanitized.appearance.theme = appearance.theme;
    }
  }

  return sanitized;
}

export const getMyWorkerProfile = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    return res.json(await getProfilePayload(user));
  } catch (error) {
    console.error('Error fetching worker profile:', error);
    return res.status(500).json({ message: 'Server error while fetching worker profile.' });
  }
};

export const updateMyWorkerProfile = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ message: 'Profile changes must be sent as an object.' });
    }

    assertAllowedKeys(req.body, TOP_LEVEL_FIELDS, 'profile');
    if ('name' in req.body) {
      user.name = cleanText(req.body.name, 'Full name', 80, { allowEmpty: false });
    }
    if ('phone' in req.body) {
      const phone = cleanText(req.body.phone, 'Phone number', 16);
      if (phone && !/^\+?[1-9]\d{7,14}$/.test(phone)) {
        throw new ProfileInputError('Please provide a valid phone number.');
      }
      user.phone = phone || undefined;
    }
    if ('workerProfile' in req.body) {
      const changes = validatedProfileUpdate(req.body.workerProfile);
      for (const [key, value] of Object.entries(changes)) {
        user.set(`workerProfile.${key}`, value);
      }
    }

    await user.save();
    return res.json({
      ...(await getProfilePayload(user)),
      message: 'Profile updated successfully.',
    });
  } catch (error) {
    if (error instanceof ProfileInputError) {
      return res.status(400).json({ message: error.message });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('Error updating worker profile:', error);
    return res.status(500).json({ message: 'Server error while updating worker profile.' });
  }
};

export const uploadWorkerAvatar = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    if (!req.file) {
      return res.status(400).json({ message: 'Select a profile image to upload.' });
    }
    const image = await saveImage(req.file, 'hire-helper/worker-avatars', 'worker-avatar');
    user.avatarUrl = image.url;
    await user.save();
    return res.json({
      ...(await getProfilePayload(user)),
      message: 'Profile picture updated successfully.',
      imageProvider: image.provider,
    });
  } catch (error) {
    console.error('Error uploading worker profile picture:', error);
    return res.status(500).json({ message: 'Server error while uploading profile picture.' });
  }
};

export const removeWorkerAvatar = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    user.avatarUrl = '';
    await user.save();
    return res.json({
      ...(await getProfilePayload(user)),
      message: 'Profile picture removed.',
    });
  } catch (error) {
    console.error('Error removing worker profile picture:', error);
    return res.status(500).json({ message: 'Server error while removing profile picture.' });
  }
};

export const addWorkerPortfolioImage = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    if (!req.file) {
      return res.status(400).json({ message: 'Select a portfolio image to upload.' });
    }
    if ((user.workerProfile?.portfolio?.length || 0) >= 6) {
      return res.status(409).json({ message: 'You can add up to 6 portfolio images.' });
    }

    const image = await saveImage(req.file, 'hire-helper/worker-portfolios', 'worker-portfolio');
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id, 'workerProfile.portfolio.5': { $exists: false } },
      {
        $push: {
          'workerProfile.portfolio': {
            url: image.url,
            createdAt: new Date(),
          },
        },
      },
      { new: true, runValidators: true }
    );
    if (!updatedUser) {
      return res.status(409).json({ message: 'The portfolio is full. Remove an image before adding another.' });
    }
    return res.json({
      ...(await getProfilePayload(updatedUser)),
      message: 'Portfolio image added successfully.',
      imageProvider: image.provider,
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('Error adding worker portfolio image:', error);
    return res.status(500).json({ message: 'Server error while adding portfolio image.' });
  }
};

export const removeWorkerPortfolioImage = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    if (!mongoose.isValidObjectId(req.params.imageId)) {
      return res.status(400).json({ message: 'A valid portfolio image ID is required.' });
    }
    const updatedUser = await User.findOneAndUpdate(
      { _id: user._id },
      { $pull: { 'workerProfile.portfolio': { _id: req.params.imageId } } },
      { new: true }
    );
    if (!updatedUser || updatedUser.workerProfile.portfolio.length === user.workerProfile.portfolio.length) {
      return res.status(404).json({ message: 'Portfolio image not found.' });
    }
    return res.json({
      ...(await getProfilePayload(updatedUser)),
      message: 'Portfolio image removed from your profile.',
    });
  } catch (error) {
    console.error('Error removing worker portfolio image:', error);
    return res.status(500).json({ message: 'Server error while removing portfolio image.' });
  }
};

export const getWorkerSettings = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;
    return res.json(buildSettingsPayload(user));
  } catch (error) {
    console.error('Error fetching worker settings:', error);
    return res.status(500).json({ message: 'Server error while fetching worker settings.' });
  }
};

export const updateWorkerSettings = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;

    const sanitized = sanitizeWorkerSettings(req.body || {});
    const currentSettings = normalizeWorkerSettings(user.workerSettings || {});
    const merged = {
      notifications: { ...currentSettings.notifications, ...(sanitized.notifications || {}) },
      jobPreferences: { ...currentSettings.jobPreferences, ...(sanitized.jobPreferences || {}) },
      privacy: { ...currentSettings.privacy, ...(sanitized.privacy || {}) },
      appearance: { ...currentSettings.appearance, ...(sanitized.appearance || {}) },
    };

    if (typeof req.body?.availability === 'boolean') {
      user.workerProfile = user.workerProfile || {};
      user.workerProfile.isAvailable = req.body.availability;
      user.markModified('workerProfile');
    }

    user.workerSettings = merged;
    user.markModified('workerSettings');
    if (merged.notifications) {
      user.notificationPreferences = {
        inApp: merged.notifications.inApp !== false,
        email: merged.notifications.email !== false,
      };
      user.markModified('notificationPreferences');
    }
    await user.save();
    return res.json({ ...buildSettingsPayload(user), message: 'Saved Successfully' });
  } catch (error) {
    if (error instanceof ProfileInputError) {
      return res.status(400).json({ message: error.message });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('Error updating worker settings:', error);
    return res.status(500).json({ message: 'Server error while updating worker settings.' });
  }
};

export const getMyWorkerReviews = async (req, res) => {
  try {
    const user = await requireWorker(req, res);
    if (!user) return;

    const data = await getWorkerReviewsPaginated(user._id, {
      page: req.query.page,
      limit: req.query.limit,
    });

    return res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error('Error fetching worker reviews:', error);
    return res.status(500).json({ message: 'Server error while fetching your reviews.' });
  }
};
