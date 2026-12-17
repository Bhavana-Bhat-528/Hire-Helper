import mongoose from 'mongoose';
import User from '../models/User.js';
import Task from '../models/Task.js';
import { getWorkersRatingSummaries, getWorkerReviewsPaginated, emptyRatingSummary } from '../utils/reviewStats.js';

const CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other'];

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function providerFields({ includePortfolio = false } = {}) {
  return {
    name: 1,
    avatarUrl: 1,
    isVerified: 1,
    createdAt: 1,
    'workerProfile.professionalTitle': 1,
    'workerProfile.bio': 1,
    'workerProfile.skills': 1,
    'workerProfile.experienceYears': 1,
    'workerProfile.city': 1,
    'workerProfile.state': 1,
    'workerProfile.serviceAreas': 1,
    'workerProfile.startingRate': 1,
    'workerProfile.rateType': 1,
    'workerProfile.languages': 1,
    'workerProfile.isAvailable': 1,
    'workerSettings.privacy.profileVisibility': 1,
    ...(includePortfolio ? { 'workerProfile.portfolio': 1 } : {}),
  };
}

async function providerStats(providerIds) {
  const [groupedTasks, reviewMap] = await Promise.all([
    Task.aggregate([
      {
        $match: {
          assignedTo: { $in: providerIds },
          status: { $in: ['Completed', 'In Progress', 'Assigned', 'Awaiting Review'] },
        },
      },
      {
        $group: {
          _id: '$assignedTo',
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
          activeTasks: {
            $sum: { $cond: [{ $ne: ['$status', 'Completed'] }, 1, 0] },
          },
        },
      },
    ]),
    getWorkersRatingSummaries(providerIds),
  ]);
  const taskMap = new Map(groupedTasks.map((entry) => [String(entry._id), entry]));
  const merged = new Map();
  for (const id of providerIds) {
    const key = String(id);
    const t = taskMap.get(key) || {};
    const r = reviewMap.get(key) || emptyRatingSummary();
    merged.set(key, {
      completedTasks: t.completedTasks || 0,
      activeTasks: t.activeTasks || 0,
      reviewCount: r.reviewCount,
      averageRating: r.averageRating,
      distribution: r.distribution,
    });
  }
  return merged;
}

export const getProviders = async (req, res) => {
  try {
    const filter = {
      role: 'jobseeker',
      'workerProfile.isAvailable': { $ne: false },
      $or: [
        { 'workerSettings.privacy.profileVisibility': { $ne: 'private' } },
        { 'workerSettings.privacy.profileVisibility': { $exists: false } },
      ],
    };
    const clauses = [];
    if (typeof req.query.search === 'string' && req.query.search.trim()) {
      const search = new RegExp(escapeRegex(req.query.search.trim().slice(0, 100)), 'i');
      clauses.push({
        $or: [
          { name: search },
          { 'workerProfile.professionalTitle': search },
          { 'workerProfile.skills': search },
          { 'workerProfile.city': search },
          { 'workerProfile.state': search },
          { 'workerProfile.serviceAreas': search },
        ],
      });
    }

    if (typeof req.query.location === 'string' && req.query.location.trim()) {
      const location = new RegExp(escapeRegex(req.query.location.trim().slice(0, 100)), 'i');
      clauses.push({
        $or: [
          { 'workerProfile.city': location },
          { 'workerProfile.state': location },
          { 'workerProfile.serviceAreas': location },
        ],
      });
    }

    if (typeof req.query.category === 'string' && req.query.category.trim()) {
      if (!CATEGORIES.includes(req.query.category.trim())) {
        return res.status(400).json({ message: 'Select a supported service category.' });
      }
      clauses.push({ 'workerProfile.skills': req.query.category.trim() });
    }

    if (clauses.length) filter.$and = clauses;

    const providers = await User.find(filter)
      .select(providerFields())
      .sort({ createdAt: -1 })
      .lean();
    const stats = await providerStats(providers.map((provider) => provider._id));
    const providersWithStats = providers.map((provider) => {
      const s = stats.get(String(provider._id));
      return {
        ...provider,
        id: provider._id,
        stats: {
          completedTasks: s?.completedTasks || 0,
          activeTasks: s?.activeTasks || 0,
          reviewCount: s?.reviewCount || 0,
          averageRating: s?.averageRating ?? null,
        },
      };
    });

    return res.json({
      success: true,
      count: providersWithStats.length,
      providers: providersWithStats,
    });
  } catch (error) {
    console.error('Error fetching providers:', error);
    return res.status(500).json({ message: 'Server error while fetching providers.' });
  }
};

export const getProviderById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'A valid provider ID is required.' });
    }
    const provider = await User.findOne({ _id: req.params.id, role: 'jobseeker' })
      .select(providerFields({ includePortfolio: true }))
      .lean();

    if (!provider) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    const profileVisibility = provider.workerSettings?.privacy?.profileVisibility;
    const isAvailable = provider.workerProfile?.isAvailable !== false;
    if (profileVisibility === 'private' || !isAvailable) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    const stats = await providerStats([provider._id]);
    const providerStat = stats.get(String(provider._id));
    return res.json({
      success: true,
      provider: {
        ...provider,
        id: provider._id,
        stats: {
          completedTasks: providerStat?.completedTasks || 0,
          activeTasks: providerStat?.activeTasks || 0,
          reviewCount: providerStat?.reviewCount || 0,
          averageRating: providerStat?.averageRating ?? null,
          distribution: providerStat?.distribution || emptyRatingSummary().distribution,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching provider profile:', error);
    return res.status(500).json({ message: 'Server error while fetching provider profile.' });
  }
};

export const getProviderReviews = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'A valid provider ID is required.' });
    }

    const provider = await User.findOne({ _id: req.params.id, role: 'jobseeker' })
      .select('workerProfile.isAvailable workerSettings.privacy.profileVisibility')
      .lean();

    if (!provider) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    const profileVisibility = provider.workerSettings?.privacy?.profileVisibility;
    const isAvailable = provider.workerProfile?.isAvailable !== false;
    if (profileVisibility === 'private' || !isAvailable) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    const data = await getWorkerReviewsPaginated(provider._id, {
      page: req.query.page,
      limit: req.query.limit,
    });

    return res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error('Error fetching provider reviews:', error);
    return res.status(500).json({ message: 'Server error while fetching provider reviews.' });
  }
};
