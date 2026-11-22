import { useState, useEffect } from 'react';
import './Feed.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';

const CATEGORIES = [
  { name: 'Plumbing', icon: '🔧', desc: 'Pipes, leaks & drains' },
  { name: 'Electrical', icon: '⚡', desc: 'Wiring, fixtures & outlets' },
  { name: 'Cleaning', icon: '🧹', desc: 'Home & office deep cleaning' },
  { name: 'Tutoring', icon: '📚', desc: 'Academic & skills coaching' },
  { name: 'Delivery', icon: '📦', desc: 'Errands & local hauling' },
  { name: 'Design', icon: '🎨', desc: 'Graphics & visual crafting' },
  { name: 'Other', icon: '🛠️', desc: 'Handyman & custom tasks' },
];

export default function Feed({ onNavigate, onSelectCategory, onViewProviderProfile }) {
  const { user, stats } = useAuth();
  const [activeTasks, setActiveTasks] = useState([]);
  const [providers, setProviders] = useState([]);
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
            const active = tasksRes.tasks.filter((t) => t.status === 'Open' || t.status === 'In Progress');
            setActiveTasks(active);
          }
          if (providersRes && providersRes.providers) {
            setProviders(providersRes.providers.slice(0, 4));
          }
        }
      } catch (err) {
        if (isMounted) {
          console.error('Error loading feed data:', err);
          setError(err.message || 'Unable to connect to service backend');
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

  return (
    <div className="feed-container">
      {/* Hero Banner */}
      <section className="feed-hero">
        <div className="feed-hero-content">
          <span className="feed-hero-tag">Hire-Helper Community Hub</span>
          <h2>Hello, {user?.name?.split(' ')[0] || 'Neighbor'}!</h2>
          <p>
            Have an everyday task, repair, or project? Discover local service specialists or post a service request to ask available providers to help.
          </p>
          <div className="feed-hero-actions">
            <Button
              variant="accent"
              onClick={() => onNavigate('submit-request')}
            >
              Post a Service Request
            </Button>
            <Button
              variant="outline"
              onClick={() => onNavigate('providers')}
              style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.3)' }}
            >
              Find Service Providers
            </Button>
          </div>
        </div>
      </section>

      {/* User Task Metrics */}
      <div className="stats-grid">
        <Card className="stat-card">
          <div className="stat-icon teal">
            <svg className="icn" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
          </div>
          <div className="stat-info">
            <div className="stat-value">{stats?.totalRequests ?? activeTasks.length}</div>
            <div className="stat-label">Total Requests Posted</div>
          </div>
        </Card>

        <Card className="stat-card">
          <div className="stat-icon marigold">
            <svg className="icn" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="stat-info">
            <div className="stat-value">{stats?.activeRequests ?? activeTasks.length}</div>
            <div className="stat-label">Active Tasks / Requests</div>
          </div>
        </Card>

        <Card className="stat-card">
          <div className="stat-icon coral">
            <svg className="icn" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
          <div className="stat-info">
            <div className="stat-value">{stats?.completedRequests ?? 0}</div>
            <div className="stat-label">Completed Tasks</div>
          </div>
        </Card>
      </div>

      {/* Category Discovery Shortcuts */}
      <section>
        <div className="section-header">
          <h3>Popular Service Categories</h3>
          <button
            className="section-link"
            onClick={() => onNavigate('providers')}
          >
            Explore all services &rarr;
          </button>
        </div>

        <div className="categories-grid">
          {CATEGORIES.map((cat) => (
            <Card
              key={cat.name}
              className="category-chip"
              onClick={() => {
                if (onSelectCategory) onSelectCategory(cat.name);
                onNavigate('providers');
              }}
            >
              <div className="category-chip-icon">{cat.icon}</div>
              <div className="category-chip-name">{cat.name}</div>
            </Card>
          ))}
        </div>
      </section>

      {/* Two Column Layout: Current Requests & Featured Providers */}
      <div className="feed-split-layout">
        {/* Left: Your Active Requests */}
        <section>
          <div className="section-header">
            <h3>Your Active Requests</h3>
            <button
              className="section-link"
              onClick={() => onNavigate('my-requests')}
            >
              View My Requests &rarr;
            </button>
          </div>

          {loading ? (
            <Card className="empty-state-box">
              <p>Loading your requests from server...</p>
            </Card>
          ) : error ? (
            <Card className="empty-state-box">
              <p style={{ color: 'var(--coral)' }}>{error}</p>
            </Card>
          ) : activeTasks.length === 0 ? (
            <Card className="empty-state-box">
              <div style={{ fontSize: '32px', marginBottom: '8px' }}>📋</div>
              <strong>No active requests right now</strong>
              <p>You do not have any open or ongoing service requests.</p>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onNavigate('submit-request')}
              >
                Create a Request
              </Button>
            </Card>
          ) : (
            activeTasks.slice(0, 3).map((task) => (
              <Card
                key={task._id || task.id}
                className="mini-request-card"
                onClick={() => onNavigate('my-requests')}
                style={{ cursor: 'pointer' }}
              >
                <div>
                  <div className="mini-req-title">{task.title}</div>
                  <div className="mini-req-meta">
                    <span>🏷️ {task.category}</span>
                    <span>💰 {formatINR(task.budget)}</span>
                    {task.assignedTo ? (
                      <span style={{ color: 'var(--teal)', fontWeight: 600 }}>
                        ✓ Provider: {task.assignedTo.name}
                      </span>
                    ) : task.applicants?.length > 0 ? (
                      <span style={{ color: '#8A5A0A', fontWeight: 600 }}>
                        ⏳ Provider response pending
                      </span>
                    ) : null}
                  </div>
                </div>
                <Badge status={task.status} />
              </Card>
            ))
          )}
        </section>

        {/* Right: Available Service Providers */}
        <section>
          <div className="section-header">
            <h3>Available Service Providers</h3>
            <button
              className="section-link"
              onClick={() => onNavigate('providers')}
            >
              Browse Directory &rarr;
            </button>
          </div>

          {loading ? (
            <Card className="empty-state-box">
              <p>Loading providers...</p>
            </Card>
          ) : providers.length === 0 ? (
            <Card className="empty-state-box">
              <p>No verified providers currently listed.</p>
            </Card>
          ) : (
            providers.map((p) => {
              const pId = p.id || p._id;
              const pInitials = p.name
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
                  className="mini-provider-card"
                  onClick={() => onViewProviderProfile(pId)}
                  style={{ cursor: 'pointer' }}
                >
                  <Avatar initials={pInitials} src={p.avatarUrl} size={42} />
                  <div className="mini-prov-info">
                    <div className="mini-prov-name">{p.name}</div>
                    <div className="mini-prov-role">Verified Service Provider</div>
                    <div className="mini-prov-stats">
                      {p.stats?.completedTasks || 0} completed tasks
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
                    Profile &rarr;
                  </Button>
                </Card>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
