import mongoose from 'mongoose';
import Review from '../models/Review.js';

export function emptyRatingSummary() {
  return {
    averageRating: null,
    reviewCount: 0,
    distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  };
}

/**
 * Aggregate genuine rating summary and star distribution for one or more workers.
 * Only valid integer ratings (1-5) are included; skipped reviews are never stored in Review.
 */
export async function getWorkersRatingSummaries(workerIds = []) {
  const objectIds = workerIds
    .filter((id) => mongoose.isValidObjectId(id))
    .map((id) => new mongoose.Types.ObjectId(String(id)));

  const map = new Map();
  for (const id of objectIds) {
    map.set(String(id), emptyRatingSummary());
  }

  if (!objectIds.length) return map;

  const grouped = await Review.aggregate([
    {
      $match: {
        worker: { $in: objectIds },
        rating: { $gte: 1, $lte: 5 },
      },
    },
    {
      $group: {
        _id: '$worker',
        reviewCount: { $sum: 1 },
        averageRating: { $avg: '$rating' },
        star5: { $sum: { $cond: [{ $eq: ['$rating', 5] }, 1, 0] } },
        star4: { $sum: { $cond: [{ $eq: ['$rating', 4] }, 1, 0] } },
        star3: { $sum: { $cond: [{ $eq: ['$rating', 3] }, 1, 0] } },
        star2: { $sum: { $cond: [{ $eq: ['$rating', 2] }, 1, 0] } },
        star1: { $sum: { $cond: [{ $eq: ['$rating', 1] }, 1, 0] } },
      },
    },
  ]);

  for (const row of grouped) {
    const key = String(row._id);
    map.set(key, {
      averageRating: row.reviewCount > 0 ? Number(row.averageRating.toFixed(1)) : null,
      reviewCount: row.reviewCount || 0,
      distribution: {
        5: row.star5 || 0,
        4: row.star4 || 0,
        3: row.star3 || 0,
        2: row.star2 || 0,
        1: row.star1 || 0,
      },
    });
  }

  return map;
}

export async function getWorkerRatingSummary(workerId) {
  if (!mongoose.isValidObjectId(workerId)) return emptyRatingSummary();
  const map = await getWorkersRatingSummaries([workerId]);
  return map.get(String(workerId)) || emptyRatingSummary();
}

/**
 * Fetch paginated reviews (newest first) + overall rating summary for a worker.
 * Strips private reviewer fields (email, phone) from public payloads.
 */
export async function getWorkerReviewsPaginated(workerId, { page = 1, limit = 5 } = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(20, Math.max(1, Number.parseInt(limit, 10) || 5));
  const skip = (safePage - 1) * safeLimit;

  const [summary, rawReviews] = await Promise.all([
    getWorkerRatingSummary(workerId),
    Review.find({ worker: workerId, rating: { $gte: 1, $lte: 5 } })
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .populate('requester', 'name avatarUrl')
      .populate('task', 'title category')
      .lean(),
  ]);

  const reviews = rawReviews.map((review) => ({
    id: String(review._id),
    rating: review.rating,
    comment: typeof review.comment === 'string' ? review.comment.trim() : '',
    createdAt: review.createdAt,
    reviewerName: review.requester?.name || 'HireHelper Customer',
    reviewerAvatar: review.requester?.avatarUrl || '',
    taskTitle: review.task?.title || 'Completed Service',
    taskCategory: review.task?.category || '',
  }));

  const total = summary.reviewCount;
  return {
    summary,
    reviews,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      hasMore: skip + reviews.length < total,
    },
  };
}

