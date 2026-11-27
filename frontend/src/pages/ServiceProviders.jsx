import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import './ServiceProviders.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import api from '../utils/api.js';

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
  const resolvedInitialCategory =
    initialCategory || (CATEGORIES.includes(urlCategory) ? urlCategory : 'All');

  const [providers, setProviders] = useState([]);
  const [search, setSearch] = useState('');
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

  const handleProviderClick = (providerId) => {
    if (onViewProviderProfile) {
      onViewProviderProfile(providerId);
    }
  };

  return (
    <div className="providers-page-container">
      {/* Search & Filter Header */}
      <div className="providers-search-header">
        <div className="search-controls-row">
          <div className="provider-search-box">
            <svg className="search-icn icn" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder="Search providers by name or skills..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ minWidth: '200px' }}>
            <input
              type="text"
              placeholder="Filter by city/location..."
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
          {CATEGORIES.map((cat) => (
            <FilterPill
              key={cat}
              active={selectedCategory === cat}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </FilterPill>
          ))}
        </div>
      </div>

      {/* Grid of Providers */}
      {loading ? (
        <Card style={{ padding: '40px', textAlign: 'center', color: 'var(--ink-soft)' }}>
          <p>Loading service providers...</p>
        </Card>
      ) : error ? (
        <Card style={{ padding: '36px', textAlign: 'center' }}>
          <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error}</p>
          <Button variant="outline" size="sm" onClick={fetchProviders}>
            Retry
          </Button>
        </Card>
      ) : providers.length === 0 ? (
        <Card style={{ padding: '60px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: '42px', marginBottom: '12px' }}>🔍</div>
          <h3 style={{ margin: '0 0 8px' }}>No service providers match your search</h3>
          <p style={{ color: 'var(--ink-soft)', maxWidth: '420px', margin: '0 auto 20px' }}>
            Try adjusting your search terms or clearing filters. You can also post a general request and providers will discover your task!
          </p>
          <Button
            variant="accent"
            onClick={() => {
              setSearch('');
              setLocationFilter('');
              setSelectedCategory('All');
            }}
          >
            Reset Filters
          </Button>
        </Card>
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

            return (
              <Card
                key={pId}
                className="provider-card"
                onClick={() => handleProviderClick(pId)}
                style={{ cursor: 'pointer' }}
              >
                <div className="provider-card-header">
                  <Avatar initials={initials} src={p.avatarUrl} size={54} />
                  <div className="provider-meta">
                    <h3>{p.name}</h3>
                    <div className={`provider-badge-verified${p.isVerified ? '' : ' provider-badge-unverified'}`}>
                      {p.isVerified && (
                        <svg className="icn" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                          <polyline points="22 4 12 14.01 9 11.01" />
                        </svg>
                      )}
                      {p.isVerified ? 'Verified Provider' : 'Service Provider'}
                    </div>
                  </div>
                </div>

                  <div className="provider-professional-info">
                    <strong>{p.workerProfile?.professionalTitle || 'Skilled Service Provider'}</strong>
                    <span>{[p.workerProfile?.city, p.workerProfile?.state].filter(Boolean).join(', ') || 'Location not provided'}</span>
                    <span className={`provider-availability${p.workerProfile?.isAvailable === false ? ' is-unavailable' : ''}`}>
                      {p.workerProfile?.isAvailable === false ? 'Unavailable' : 'Available for work'}
                    </span>
                    {p.workerProfile?.skills?.length > 0 && (
                      <div className="provider-skill-list">
                        {p.workerProfile.skills.slice(0, 4).map((skill) => <span key={skill}>{skill}</span>)}
                        {p.workerProfile.skills.length > 4 && <span>+{p.workerProfile.skills.length - 4}</span>}
                      </div>
                    )}
                  </div>

                  <div className="provider-stats-strip">
                  <div className="prov-stat-item">
                    <span className="prov-stat-num">{p.stats?.completedTasks || 0}</span>
                    <span style={{ color: 'var(--ink-soft)' }}>Jobs Completed</span>
                  </div>
                  <div className="prov-stat-item">
                    <span className="prov-stat-num">{p.workerProfile?.experienceYears || 0}</span>
                    <span style={{ color: 'var(--ink-soft)' }}>Years Experience</span>
                  </div>
                </div>

                <div className="provider-card-actions">
                  <Button
                    variant="outline"
                    size="sm"
                    style={{ flex: 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleProviderClick(pId);
                    }}
                  >
                    View Full Profile &rarr;
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
