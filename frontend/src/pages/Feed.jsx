import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Feed.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';
import { CategoryIcon } from '../utils/categoryIcons.jsx';

const CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Feed({ onNavigate, onSelectCategory, onViewProviderProfile }) {
  const { user, stats } = useAuth();
  const navigate = useNavigate();
  const [activeTasks, setActiveTasks] = useState([]);
  const [providers, setProviders] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadFeedData() {
      try {
        setLoading(true);
        setError(null);
        const [tasksRes, providersRes] = await Promise.all([
          api.get('/tasks/my'),
          api.get('/providers'),
        ]);

        if (isMounted) {
          if (tasksRes && tasksRes.tasks) {
            const active = tasksRes.tasks.filter(
              (t) => t.status === 'Open' || t.status === 'Assigned' || t.status === 'In Progress' || t.status === 'Awaiting Review'
            );
            setActiveTasks(active);
          }
          if (providersRes && providersRes.providers) {
            setProviders(providersRes.providers.slice(0, 5));
          }
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error loading feed data:', err);
          setError(err.message || 'Unable to load your activity right now.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadFeedData();
    return () => {
      isMounted = false;
    };
  }, [user]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/user/providers?search=${encodeURIComponent(trimmed)}`);
    } else {
      onNavigate('providers');
    }
  };

  const firstName = user?.name?.split(' ')[0] || 'there';

  return (
    <div className="feed-container">
      {/* Compact Discovery Introduction */}
      <section className="feed-discovery">
        <div>
          <p className="feed-greeting-eyebrow">
            {getGreeting()}, {firstName}
          </p>
          <h2 className="feed-discovery-title">What do you need a hand with today?</h2>
        </div>

        <form className="feed-search-form" onSubmit={handleSearchSubmit}>
          <AppIcon name="search" size={16} className="feed-search-icon" />
          <input
            type="text"
            className="feed-search-input"
            placeholder="Search for plumbing, cleaning, repairs, or a specialist..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search services or providers"
          />
          <Button type="submit" variant="primary" size="sm">
            Find Help
          </Button>
        </form>

        <div className="feed-categories-row">
          <span className="feed-categories-label">Popular:</span>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className="feed-category-pill"
              onClick={() => {
                if (onSelectCategory) onSelectCategory(cat);
                onNavigate('providers');
              }}
            >
              <CategoryIcon category={cat} size={14} />
              <span>{cat}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Compact Activity Summary Strip */}
      <div className="feed-summary-strip">
        <div className="feed-summary-metrics">
          <div className="summary-metric">
            <span className="summary-metric-val">{stats?.activeRequests ?? activeTasks.length}</span>
            <span className="summary-metric-label">Active requests</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-metric">
            <span className="summary-metric-val">{stats?.totalRequests ?? activeTasks.length}</span>
            <span className="summary-metric-label">Total posted</span>
          </div>
          <div className="summary-divider" />
          <div className="summary-metric">
            <span className="summary-metric-val">{stats?.completedRequests ?? 0}</span>
            <span className="summary-metric-label">Completed</span>
          </div>
        </div>

        <Button
          variant="accent"
          size="sm"
          onClick={() => onNavigate('submit-request')}
        >
          <AppIcon name="plus" size={14} />
          <span>Post a Request</span>
        </Button>
      </div>

      {/* Main Split: Active Requests & Trusted Providers */}
      <div className="feed-split-layout">
        {/* Left: Active Requests */}
        <section>
          <div className="section-header">
            <h3>Your Active Requests</h3>
            <button
              type="button"
              className="section-link"
              onClick={() => onNavigate('my-requests')}
            >
              <span>Manage all</span>
              <AppIcon name="arrowRight" size={13} />
            </button>
          </div>

          {loading ? (
            <div className="feed-empty-box">
              <p style={{ margin: 0 }}>Loading your requests...</p>
            </div>
          ) : error ? (
            <div className="feed-empty-box">
              <p style={{ color: 'var(--coral)', margin: 0 }}>{error}</p>
            </div>
          ) : activeTasks.length === 0 ? (
            <div className="feed-empty-box">
              <div className="feed-empty-icon">
                <AppIcon name="requests" size={20} />
              </div>
              <h4>No active requests right now</h4>
              <p>Post a task to connect with verified local service providers.</p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onNavigate('submit-request')}
              >
                Post your first request
              </Button>
            </div>
          ) : (
            <div className="feed-list-surface">
              {activeTasks.slice(0, 4).map((task) => {
                const taskId = task._id || task.id;
                const pendingCount = (task.applicants || []).filter((a) => a.status === 'pending').length;

                return (
                  <div
                    key={taskId}
                    className="feed-request-row"
                    onClick={() => onNavigate('task-details', taskId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onNavigate('task-details', taskId);
                      }
                    }}
                  >
                    <div className="feed-req-main">
                      <h4 className="feed-req-title">{task.title}</h4>
                      <div className="feed-req-meta">
                        <span className="feed-req-meta-item">
                          <CategoryIcon category={task.category} size={13} />
                          <span>{task.category}</span>
                        </span>
                        <span className="feed-req-meta-item" style={{ fontWeight: 600, color: 'var(--ink)' }}>
                          {formatINR(task.budget)}
                        </span>
                        {task.location && (
                          <span className="feed-req-meta-item">
                            <AppIcon name="location" size={12} />
                            <span>{task.location}</span>
                          </span>
                        )}
                      </div>

                      {task.assignedTo ? (
                        <div className="feed-req-status-note assigned">
                          <AppIcon name="verified" size={13} />
                          <span>Assigned to {task.assignedTo.name}</span>
                        </div>
                      ) : pendingCount > 0 ? (
                        <div className="feed-req-status-note pending">
                          <AppIcon name="clock" size={13} />
                          <span>
                            {pendingCount} pending response{pendingCount === 1 ? '' : 's'}
                          </span>
                        </div>
                      ) : null}
                    </div>

                    <Badge status={task.status} />
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Local Providers */}
        <section>
          <div className="section-header">
            <h3>People Ready to Help</h3>
            <button
              type="button"
              className="section-link"
              onClick={() => onNavigate('providers')}
            >
              <span>Browse directory</span>
              <AppIcon name="arrowRight" size={13} />
            </button>
          </div>

          {loading ? (
            <div className="feed-empty-box">
              <p style={{ margin: 0 }}>Loading providers...</p>
            </div>
          ) : providers.length === 0 ? (
            <div className="feed-empty-box">
              <p style={{ margin: 0 }}>No verified providers listed yet.</p>
            </div>
          ) : (
            <div className="feed-list-surface">
              {providers.map((p) => {
                const pId = p.id || p._id;
                const pInitials = p.name
                  ? p.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .toUpperCase()
                      .slice(0, 2)
                  : 'SP';
                const primarySkills = (p.skills || []).slice(0, 2).join(', ');

                return (
                  <div
                    key={pId}
                    className="feed-provider-row"
                    onClick={() => onViewProviderProfile(pId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onViewProviderProfile(pId);
                      }
                    }}
                  >
                    <Avatar initials={pInitials} src={p.avatarUrl} size={44} />
                    <div className="feed-prov-info">
                      <div className="feed-prov-name-row">
                        <span className="feed-prov-name">{p.name}</span>
                        <AppIcon name="verified" size={14} className="feed-prov-verified" title="Verified Provider" />
                      </div>
                      <div className="feed-prov-meta">
                        {primarySkills ? <span>{primarySkills}</span> : <span>Service Specialist</span>}
                        <span>•</span>
                        <span>{p.stats?.completedTasks || 0} completed</span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewProviderProfile(pId);
                      }}
                    >
                      View
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
