import { useId } from 'react';

/**
 * Renders 5 stars supporting exact fractional ratings (e.g. 4.3, 4.6, 3.8).
 */
export default function RatingStars({ rating = 0, size = 16, label }) {
  const uid = useId();
  const safeRating = Math.max(0, Math.min(5, Number(rating) || 0));

  return (
    <span
      className="rr-stars"
      role="img"
      aria-label={label || `${safeRating.toFixed(1)} out of 5 stars`}
      style={{ '--star-size': `${size}px` }}
    >
      {[1, 2, 3, 4, 5].map((index) => {
        const fillPct = Math.max(0, Math.min(100, (safeRating - (index - 1)) * 100));
        const gradId = `${uid}-star-${index}`;
        return (
          <svg
            key={index}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="rr-star-svg"
          >
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset={`${fillPct}%`} stopColor="#F59E0B" />
                <stop offset={`${fillPct}%`} stopColor="#E2E8F0" />
              </linearGradient>
            </defs>
            <path
              d="M12 2.25l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.15l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.25z"
              fill={`url(#${gradId})`}
              stroke={fillPct > 0 ? '#D97706' : '#CBD5E1'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        );
      })}
    </span>
  );
}

