import Avatar from '../common/Avatar/Avatar.jsx';
import Button from '../common/Button/Button.jsx';
import RatingStars from './RatingStars.jsx';
import './RatingReviews.css';

function formatReviewDate(value) {
  if (!value) return 'Recently';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'HC'
  );
}

export default function RatingReviewsSection({
  id = 'customer-reviews',
  title = 'Customer Reviews & Ratings',
  summary = { averageRating: null, reviewCount: 0, distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 } },
  reviews = [],
  loading = false,
  loadingMore = false,
  error = '',
  onRetry,
  hasMore = false,
  onLoadMore,
  onCollapse,
}) {
  const totalReviews = Number(summary?.reviewCount) || 0;
  const avgRating = summary?.averageRating !== null && summary?.averageRating !== undefined
    ? Number(summary.averageRating)
    : null;
  const distribution = summary?.distribution || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

  return (
    <section id={id} className="rr-section" aria-labelledby={`${id}-heading`}>
      <div className="rr-header">
        <div>
          <h3 id={`${id}-heading`} className="rr-title">{title}</h3>
          <p className="rr-subtitle">
            Verified feedback from completed HireHelper services
          </p>
        </div>
      </div>

      {loading ? (
        <div className="rr-state-box" role="status">
          Loading customer reviews...
        </div>
      ) : error ? (
        <div className="rr-state-box rr-state-error" role="alert">
          <p>{error}</p>
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              Retry
            </Button>
          )}
        </div>
      ) : (
        <>
          {/* Summary & Rating Distribution */}
          <div className="rr-overview-grid">
            <div className="rr-score-panel">
              {totalReviews > 0 && avgRating !== null ? (
                <>
                  <div className="rr-score-badge">
                    <span className="rr-score-number">{avgRating.toFixed(1)}</span>
                    <span className="rr-score-max">/ 5</span>
                  </div>
                  <RatingStars rating={avgRating} size={20} />
                  <p className="rr-score-caption">
                    Based on {totalReviews} customer {totalReviews === 1 ? 'review' : 'reviews'}.
                  </p>
                </>
              ) : (
                <div className="rr-new-pro">
                  <span className="rr-new-pro-pill">New Professional</span>
                  <p className="rr-score-caption">New Professional – No reviews yet</p>
                </div>
              )}
            </div>

            <div className="rr-dist-panel" aria-label="Rating distribution">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = Number(distribution[star]) || 0;
                const pct = totalReviews > 0 ? Math.round((count / totalReviews) * 100) : 0;
                return (
                  <div className="rr-dist-row" key={star}>
                    <span className="rr-dist-label">
                      {star} {star === 1 ? 'Star' : 'Stars'}
                    </span>
                    <div className="rr-dist-track" aria-hidden="true">
                      <div className="rr-dist-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="rr-dist-count">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Reviews List */}
          {totalReviews === 0 ? (
            <div className="rr-empty-reviews">
              No customer reviews yet. Ratings will appear here after completed jobs are reviewed.
            </div>
          ) : (
            <>
              <div className="rr-list-meta">
                <span>
                  Showing {reviews.length} of {totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
                </span>
              </div>

              <div className="rr-cards-list">
                {reviews.map((review) => (
                  <article className="rr-review-card" key={review.id}>
                    <div className="rr-review-top">
                      <div className="rr-reviewer-info">
                        <Avatar
                          initials={getInitials(review.reviewerName)}
                          src={review.reviewerAvatar}
                          size={40}
                        />
                        <div className="rr-reviewer-meta">
                          <strong className="rr-reviewer-name">{review.reviewerName}</strong>
                          <span className="rr-review-date">
                            Reviewed on: {formatReviewDate(review.createdAt)}
                          </span>
                        </div>
                      </div>
                      <div className="rr-review-rating">
                        <RatingStars rating={review.rating} size={15} />
                        <span className="rr-review-score">{Number(review.rating).toFixed(1)}</span>
                      </div>
                    </div>

                    <p className={`rr-review-comment${review.comment ? '' : ' is-empty'}`}>
                      {review.comment ? `"${review.comment}"` : 'No written feedback provided.'}
                    </p>

                    <div className="rr-review-footer">
                      <span className="rr-service-pill">
                        Service: {review.taskTitle || 'Completed Service'}
                      </span>
                    </div>
                  </article>
                ))}
              </div>

              {(hasMore || reviews.length > 5) && (
                <div className="rr-pagination-actions">
                  {hasMore && onLoadMore && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={onLoadMore}
                      disabled={loadingMore}
                    >
                      {loadingMore ? 'Loading reviews...' : 'View More Reviews'}
                    </Button>
                  )}
                  {reviews.length > 5 && onCollapse && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onCollapse}
                      disabled={loadingMore}
                    >
                      View Less
                    </Button>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}

