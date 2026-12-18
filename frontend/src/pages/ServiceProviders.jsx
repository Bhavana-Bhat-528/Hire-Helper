import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import './ServiceProviders.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Button from '../components/common/Button/Button.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import RatingStars from '../components/reviews/RatingStars.jsx';
import api from '../utils/api.js';
import { CategoryIcon } from '../utils/categoryIcons.jsx';

const CATEGORIES = [
  'All',
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

export default function ServiceProviders({
  onNavigate,
  onViewProviderProfile,
  initialCategory,
}) {
  const [searchParams] = useSearchParams();
  const urlCategory = searchParams.get('category');
  const urlSearch = searchParams.get('search') || '';
  const resolvedInitialCategory =
    initialCategory || (CATEGORIES.includes(urlCategory) ? urlCategory : 'All');
  const queryTaskId = searchParams.get('taskId') || '';

  const [providers, setProviders] = useState([]);
  const [search, setSearch] = useState(urlSearch);
  const [selectedCategory, setSelectedCategory] = useState(resolvedInitialCategory);
  const [locationFilter, setLocationFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchProviders = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (locationFilter.trim()) params.append('location', locationFilter.trim());
      if (selectedCategory !== 'All') params.append('category', selectedCategory);

      const data = await api.get(`/providers?${params.toString()}`);
      if (data && data.providers) {
        setProviders(data.providers);
      }
    } catch (err) {
      console.error('Error fetching providers:', err);
      setError(err.message || 'Could not load service providers');
    } finally {
      setLoading(false);
    }
  }, [search, locationFilter, selectedCategory]);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  const handleProviderClick = (providerId, scrollToReviews = false) => {
    if (scrollToReviews) {
      sessionStorage.setItem('hh_scroll_to_reviews', String(providerId));
    }
    if (onViewProviderProfile) {
      onViewProviderProfile(providerId, queryTaskId || undefined);
    }
  };

  const hasActiveFilters = Boolean(
    search.trim() || locationFilter.trim() || selectedCategory !== 'All'
  );

  const handleResetFilters = () => {
    setSearch('');
    setLocationFilter('');
    setSelectedCategory('All');
  };

  return (
    <div className="providers-page-container">
      {/* Search & Filter Header */}
      <div className="providers-search-header">
        <div className="search-controls-row">
          <div className="provider-search-box">
            <AppIcon name="search" size={14} className="search-icn" />
            <input
              type="text"
              placeholder="Search providers by name, skill, or specialty..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search providers"
            />
          </div>

          <div className="provider-location-box">
            <AppIcon name="location" size={14} className="search-icn" />
            <input
              type="text"
              placeholder="Filter by city or area..."
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
            />
          </div>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              style={{ height: '42px' }}
            >
              <AppIcon name="close" size={13} />
              <span>Clear Filters</span>
            </Button>
          )}
        </div>

        <div className="providers-category-row">
          {CATEGORIES.map((cat) => (
            <FilterPill
              key={cat}
              active={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat !== 'All' && <CategoryIcon category={cat} size={13} />}
              <span>{cat}</span>
            </FilterPill>
          ))}
        </div>
      </div>

      {/* Grid of Providers */}
      {loading ? (
        <div className="providers-empty-box" style={{ color: 'var(--ink-soft)' }}>
          <p style={{ margin: 0 }}>Loading service providers...</p>
        </div>
      ) : error ? (
        <div className="providers-empty-box">
          <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error}</p>
          <Button variant="outline" size="sm" onClick={fetchProviders}>
            Retry
          </Button>
        </div>
      ) : providers.length === 0 ? (
        <div className="providers-empty-box">
          <div className="providers-empty-icon">
            <AppIcon name="providers" size={20} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: '18px' }}>No matching service providers</h3>
          <p style={{ color: 'var(--ink-soft)', maxWidth: '420px', margin: '0 auto 20px' }}>
            Try adjusting your search or clearing filters. You can also post an open request so providers can reach out to you.
          </p>
          <Button variant="primary" onClick={handleResetFilters}>
            Reset Filters
          </Button>
        </div>
      ) : (
        <div className="providers-grid">
          {providers.map((p) => {
            const pId = p.id || p._id;
            const initials = p.name
              ? p.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .toUpperCase()
                  .slice(0, 2)
              : 'SP';
            const locationText = [p.workerProfile?.city, p.workerProfile?.state].filter(Boolean).join(', ');
            const bioSnippet = p.workerProfile?.bio || '';

            return (
              <div
                key={pId}
                className="provider-card"
                onClick={() => handleProviderClick(pId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleProviderClick(pId);
                  }
                }}
              >
                <div className="provider-card-header">
                  <Avatar initials={initials} src={p.avatarUrl} size={54} />
                  <div className="provider-meta">
                    <div className="provider-name-row">
                      <h3>{p.name}</h3>
                      {p.isVerified && (
                        <AppIcon name="verified" size={14} className="provider-verified-icon" title="Verified Provider" />
                      )}
                    </div>
                    <div className="provider-title-sub">
                      {p.workerProfile?.professionalTitle || 'Service Specialist'}
                    </div>

                    <div className="provider-badges-wrap">
                      <span className={`prov-status-chip ${p.workerProfile?.isAvailable === false ? 'unavailable' : 'available'}`}>
                        {p.workerProfile?.isAvailable === false ? 'Unavailable' : 'Available'}
                      </span>
                    </div>
                  </div>
                </div>

                {bioSnippet && (
                  <p className="provider-bio-snippet">{bioSnippet}</p>
                )}

                {locationText && (
                  <div className="provider-location-line">
                    <AppIcon name="location" size={12} />
                    <span>{locationText}</span>
                  </div>
                )}

                {p.workerProfile?.skills?.length > 0 && (
                  <div className="provider-skill-list">
                    {p.workerProfile.skills.slice(0, 4).map((skill) => (
                      <span key={skill} className="provider-skill-tag">{skill}</span>
                    ))}
                    {p.workerProfile.skills.length > 4 && (
                      <span className="provider-skill-tag">+{p.workerProfile.skills.length - 4}</span>
                    )}
                  </div>
                )}

                <div className="provider-rating-strip">
                  {p.stats?.reviewCount > 0 && p.stats?.averageRating !== null ? (
                    <div className="provider-rating-inline">
                      <RatingStars rating={p.stats.averageRating} size={14} />
                      <strong>{Number(p.stats.averageRating).toFixed(1)}</strong>
                      <span>
                        ({p.stats.reviewCount} {p.stats.reviewCount === 1 ? 'review' : 'reviews'})
                      </span>
                    </div>
                  ) : (
                    <span className="provider-no-reviews">New Professional – No reviews yet</span>
                  )}
                </div>

                <div className="provider-stats-strip">
                  <div className="prov-stat-item">
                    <strong>{p.stats?.completedTasks || 0}</strong> completed
                  </div>
                  <div className="prov-stat-item">
                    <strong>{p.workerProfile?.experienceYears || 0} yrs</strong> experience
                  </div>
                </div>

                <div className="provider-card-actions">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleProviderClick(pId, true);
                    }}
                  >
                    <span>View Reviews</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    style={{ flex: 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleProviderClick(pId);
                    }}
                  >
                    <span>View Profile</span>
                    <AppIcon name="arrowRight" size={13} />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
