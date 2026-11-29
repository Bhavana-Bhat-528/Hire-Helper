import { useState, useEffect, useCallback } from 'react';
import './MyRequests.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';

const STATUS_FILTERS = ['Open', 'Assigned', 'In Progress', 'Awaiting Review', 'Completed', 'Closed', 'All'];

export default function MyRequests({ onNavigate, onViewTaskDetails }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [activeFilter, setActiveFilter] = useState('Open');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadTasks = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const queryParam = activeFilter !== 'All' ? `?status=${encodeURIComponent(activeFilter)}` : '';
      const data = await api.get(`/tasks/my${queryParam}`);
      if (data && data.tasks) {
        setTasks(data.tasks);
      }
    } catch (err) {
      console.error('Error fetching user tasks:', err);
      setError(err.message || 'Could not load your service requests');
    } finally {
      setLoading(false);
    }
  }, [activeFilter]);

  useEffect(() => {
    loadTasks();
    const handleSync = () => loadTasks();
    window.addEventListener('hire-helper:sync', handleSync);
    return () => window.removeEventListener('hire-helper:sync', handleSync);
  }, [loadTasks, user]);

  const handleCardClick = (taskId) => {
    if (onViewTaskDetails) {
      onViewTaskDetails(taskId);
    } else if (onNavigate) {
      onNavigate('task-details', taskId);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return (
      t.title?.toLowerCase().includes(query) ||
      t.category?.toLowerCase().includes(query) ||
      t.description?.toLowerCase().includes(query) ||
      t.location?.toLowerCase().includes(query)
    );
  });

  return (
    <div className="my-requests-container">
      {/* Top Filter and Search Bar */}
      <div className="requests-filter-bar">
        <div className="filter-pills-row">
          {STATUS_FILTERS.map((status) => (
            <FilterPill
              key={status}
              active={activeFilter === status}
              onClick={() => setActiveFilter(status)}
            >
              {status}
            </FilterPill>
          ))}
        </div>

        <div className="search-input-wrap">
          <svg className="search-icon icn" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            placeholder="Search your requests..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Main Tasks List */}
      {loading ? (
        <Card style={{ padding: '40px', textAlign: 'center', color: 'var(--ink-soft)' }}>
          <p>Loading your requests from server...</p>
        </Card>
      ) : error ? (
        <Card style={{ padding: '36px', textAlign: 'center' }}>
          <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error}</p>
          <Button variant="outline" size="sm" onClick={loadTasks}>
            Retry
          </Button>
        </Card>
      ) : filteredTasks.length === 0 ? (
        <Card style={{ padding: '60px 24px', textAlign: 'center' }}>
          <div style={{ fontSize: '48px', marginBottom: '12px' }}>📋</div>
          <h3 style={{ margin: '0 0 8px', fontSize: '20px' }}>No requests found</h3>
          <p style={{ color: 'var(--ink-soft)', maxWidth: '440px', margin: '0 auto 24px' }}>
            {activeFilter !== 'All'
              ? `You do not have any requests currently marked as "${activeFilter}".`
              : 'You have not submitted any service requests yet. Post a task and ask skilled providers to help!'}
          </p>
          <Button variant="accent" onClick={() => onNavigate('submit-request')}>
            Submit a Request
          </Button>
        </Card>
      ) : (
        <div className="requests-list">
          {filteredTasks.map((task) => {
            const taskId = task._id || task.id;
            const applicants = task.applicants || [];
            const pendingApplicants = applicants.filter((a) => a.status === 'pending');
            const interactionCount = applicants.length;

            return (
              <Card
                key={taskId}
                className="compact-task-card"
                onClick={() => handleCardClick(taskId)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardClick(taskId);
                  }
                }}
              >
                <div className="compact-card-header">
                  <div className="compact-title-area">
                    <h3 className="compact-task-title">{task.title}</h3>
                    <span className="compact-category-tag">🏷️ {task.category}</span>
                  </div>
                  <div className="compact-header-badges">
                    {task.status === 'Open' && (
                      task.isEditable ? (
                        <span className="editability-badge editable" title="Task details can be edited">
                          ✏️ Editable
                        </span>
                      ) : (
                        <span
                          className="editability-badge locked"
                          title={task.editRestrictionReason || 'Editing locked'}
                        >
                          🔒 Locked
                        </span>
                      )
                    )}
                    <Badge status={task.status} />
                  </div>
                </div>

                <p className="compact-task-desc">
                  {task.description.length > 140
                    ? `${task.description.slice(0, 140)}...`
                    : task.description}
                </p>

                <div className="compact-card-footer">
                  <div className="compact-meta-group">
                    <div className="compact-meta-item">
                      <span className="compact-meta-label">Budget:</span>
                      <strong className="compact-meta-budget">{formatINR(task.budget)}</strong>
                    </div>
                    <div className="compact-meta-item">
                      <span className="compact-meta-label">Location:</span>
                      <strong>{task.location || 'Local / On site'}</strong>
                    </div>
                    <div className="compact-meta-item">
                      <span className="compact-meta-label">Posted:</span>
                      <span>{new Date(task.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="compact-right-group">
                    {task.assignedTo ? (
                      <span className="compact-status-pill assigned">
                        ✓ Assigned: {task.assignedTo.name}
                      </span>
                    ) : interactionCount > 0 ? (
                      <span className={`compact-status-pill interactions ${pendingApplicants.length > 0 ? 'has-pending' : ''}`}>
                        👥 {interactionCount} interaction{interactionCount === 1 ? '' : 's'}
                        {pendingApplicants.length > 0 ? ` (${pendingApplicants.length} pending)` : ''}
                      </span>
                    ) : (
                      <span className="compact-status-pill none">
                        No applications yet
                      </span>
                    )}

                    <span className="view-details-arrow" aria-hidden="true">
                      View Details &rarr;
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
