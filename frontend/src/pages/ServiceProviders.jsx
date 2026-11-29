import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search,
  MapPin,
  BadgeCheck,
  ArrowRight,
  Users,
} from 'lucide-react';
import './ServiceProviders.css';
import Button from '../components/common/Button/Button.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';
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
  const [searchParams, setSearchParams] = useSearchParams();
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

  const [openTasks, setOpenTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(queryTaskId);

  useEffect(() => {
    async function fetchUserOpenTasks() {
      try {
        const data = await api.get('/tasks/my?status=Open');
        if (data && data.tasks) {
          setOpenTasks(data.tasks);
          if (!queryTaskId && data.tasks.length === 1) {
            setSelectedTaskId(data.tasks[0]._id || data.tasks[0].id);
          }
        }
      } catch (err) {
        console.warn('Could not load user open tasks in ServiceProviders:', err.message);
      }
    }
    fetchUserOpenTasks();
  }, [queryTaskId]);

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
      onViewProviderProfile(providerId, selectedTaskId || undefined);
    }
  };

  const activeTask = openTasks.find(
    (t) => (t._id || t.id)?.toString() === selectedTaskId?.toString()
  );

  return (
    <div className="providers-page-container">
      {/* Search & Filter Header */}
      <div className="providers-search-header">
        <div className="search-controls-row">
          <div className="provider-search-box">
            <Search size={16} className="search-icn" />
            <input
              type="text"
              placeholder="Search providers by name, skill, or specialty..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search providers"
            />
          </div>

          <div className="provider-location-box">
            <MapPin size={16} className="search-icn" />
            <input
              type="text"
              placeholder="Filter by city or area..."
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              aria-label="Filter by location"
            />
          </div>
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

        {openTasks.length > 0 && (
          <div className="task-filter-strip">
            <span className="task-filter-label">
              Checking availability for:
            </span>
            <select
              className="task-filter-select"
              value={selectedTaskId}
              onChange={(e) => {
                const val = e.target.value;
                setSelectedTaskId(val);
                if (val) {
                  setSearchParams({ taskId: val });
                } else {
                  setSearchParams({});
                }
              }}
            >
              <option value="">All Tasks (General Discovery)</option>
              {openTasks.map((t) => (
                <option key={t._id || t.id} value={t._id || t.id}>
                  {t.title} ({formatINR(t.budget)})
                </option>
              ))}
            </select>
            {selectedTaskId && (
              <button
                type="button"
                className="task-filter-clear"
                onClick={() => {
                  setSelectedTaskId('');
                  setSearchParams({});
                }}
              >
                Clear filter
              </button>
            )}
            {activeTask && (
              <span className="task-filter-hint">
                Showing eligibility for <strong>{activeTask.title}</strong>
              </span>
            )}
          </div>
        )}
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
            <Users size={22} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: '18px' }}>No matching service providers</h3>
          <p style={{ color: 'var(--ink-soft)', maxWidth: '420px', margin: '0 auto 20px' }}>
            Try adjusting your search or clearing filters. You can also post an open request so providers can reach out to you.
          </p>
          <Button
            variant="primary"
            onClick={() => {
              setSearch('');
              setLocationFilter('');
              setSelectedCategory('All');
            }}
          >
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

            const targetPId = pId.toString();
            const pInteraction = activeTask?.applicants?.find((app) => {
              const applicantId = (app.applicant?._id || app.applicant?.id || app.applicant)?.toString();
              return applicantId === targetPId;
            });
            const isDeclined = pInteraction?.status === 'rejected' && pInteraction?.requestType === 'direct_invitation';
            const isPending = pInteraction?.status === 'pending';
            const isAccepted = pInteraction?.status === 'accepted';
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
                        <BadgeCheck size={16} className="provider-verified-icon" title="Verified Provider" />
                      )}
                    </div>
                    <div className="provider-title-sub">
                      {p.workerProfile?.professionalTitle || 'Service Specialist'}
                    </div>

                    <div className="provider-badges-wrap">
                      <span className={`prov-status-chip ${p.workerProfile?.isAvailable === false ? 'unavailable' : 'available'}`}>
                        {p.workerProfile?.isAvailable === false ? 'Unavailable' : 'Available'}
                      </span>
                      {isDeclined && (
                        <span className="prov-status-chip declined">Request Declined</span>
                      )}
                      {isPending && (
                        <span className="prov-status-chip pending">Request Pending</span>
                      )}
                      {isAccepted && (
                        <span className="prov-status-chip accepted">Accepted</span>
                      )}
                    </div>
                  </div>
                </div>

                {bioSnippet && (
                  <p className="provider-bio-snippet">{bioSnippet}</p>
                )}

                {locationText && (
                  <div className="provider-location-line">
                    <MapPin size={13} />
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

                <div className="provider-stats-strip">
                  <div className="prov-stat-item">
                    <strong>{p.stats?.completedTasks || 0}</strong> completed
                  </div>
                  <div className="prov-stat-item">
                    <strong>{p.workerProfile?.experienceYears || 0} yrs</strong> experience
                  </div>
                  {p.stats?.averageRating > 0 && (
                    <div className="prov-stat-item">
                      <strong>{Number(p.stats.averageRating).toFixed(1)}</strong> rating
                    </div>
                  )}
                </div>

                <div className="provider-card-actions">
                  <Button
                    variant={isDeclined ? 'danger-outline' : 'outline'}
                    size="sm"
                    style={{ flex: 1 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleProviderClick(pId);
                    }}
                  >
                    <span>{isDeclined ? 'Request Declined — View Profile' : 'View Profile'}</span>
                    <ArrowRight size={14} />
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
