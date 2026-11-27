import { useState } from 'react';
import api from '../../utils/api.js';
import './TaskReviewCard.css';

export default function TaskReviewCard({ task, onCompleted }) {
  const taskId = task._id || task.id;
  const workerName = task.assignedTo?.name || 'your service provider';

  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmSkip, setConfirmSkip] = useState(false);

  const activeStar = hovered || rating;

  const handleSubmit = async (skipReview = false) => {
    setError('');
    if (!skipReview && (rating < 1 || rating > 5)) {
      setError('Please select a rating between 1 and 5 stars.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = skipReview
        ? { skipReview: true }
        : { skipReview: false, rating, comment: comment.trim() };

      const res = await api.post(`/tasks/${taskId}/complete-review`, payload);
      if (onCompleted) {
        await onCompleted(res);
      }
    } catch (err) {
      setError(err.message || 'Unable to complete task. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="trc-card" aria-labelledby="trc-heading">
      <div className="trc-header">
        <span className="trc-eyebrow">Completion Verified · Final Step</span>
        <h3 id="trc-heading">How was your experience?</h3>
        <p className="trc-sub">
          <strong>{workerName}</strong> verified completion of <strong>{task.title}</strong>.
          Leave a rating or complete without a review to close the job.
        </p>
      </div>

      {error && <div className="trc-error" role="alert">{error}</div>}

      <div className="trc-stars" role="radiogroup" aria-label="Star rating">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={rating === star}
            aria-label={`${star} star${star === 1 ? '' : 's'}`}
            className={`trc-star ${star <= activeStar ? 'is-active' : ''}`}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => setRating(star)}
            disabled={submitting}
          >
            ★
          </button>
        ))}
        {rating > 0 && (
          <span className="trc-rating-label">{rating} / 5</span>
        )}
      </div>

      <label className="trc-field">
        <span>Review description (optional)</span>
        <textarea
          rows={3}
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share how the service went (optional)…"
          disabled={submitting}
        />
      </label>

      {confirmSkip ? (
        <div className="trc-skip-confirm">
          <p>Close <strong>{task.title}</strong> as Completed without leaving a review?</p>
          <div className="trc-actions">
            <button
              type="button"
              className="trc-btn trc-btn-outline"
              onClick={() => setConfirmSkip(false)}
              disabled={submitting}
            >
              Back
            </button>
            <button
              type="button"
              className="trc-btn trc-btn-primary"
              onClick={() => handleSubmit(true)}
              disabled={submitting}
            >
              {submitting ? 'Completing…' : 'Confirm & Complete'}
            </button>
          </div>
        </div>
      ) : (
        <div className="trc-actions">
          <button
            type="button"
            className="trc-btn trc-btn-outline"
            onClick={() => setConfirmSkip(true)}
            disabled={submitting}
          >
            Complete Without Review
          </button>
          <button
            type="button"
            className="trc-btn trc-btn-primary"
            onClick={() => handleSubmit(false)}
            disabled={submitting || rating < 1}
          >
            {submitting ? 'Submitting…' : 'Submit Review & Complete'}
          </button>
        </div>
      )}
    </section>
  );
}

