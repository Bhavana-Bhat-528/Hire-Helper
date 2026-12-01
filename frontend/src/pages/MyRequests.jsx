import { useState, useEffect, useCallback } from 'react';
import './MyRequests.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';
import { CategoryIcon } from '../utils/categoryIcons.jsx';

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
          <AppIcon name="search" size={14} className="search-icon" />
          <input
            type="text"
            placeholder="Search your requests..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search requests"
          />
        </div>
      </div>

      {/* Main Tasks List */}
      {loading ? (
        <div className="requests-empty-card" style={{ color: 'var(--ink-soft)' }}>
          <p style={{ margin: 0 }}>Loading your requests...</p>
        </div>
      ) : error ? (
        <div className="requests-empty-card">
          <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error}</p>
          <Button variant="outline" size="sm" onClick={loadTasks}>
            Retry
          </Button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="requests-empty-card">
          <div className="requests-empty-icon">
            <AppIcon name="requests" size={20} />
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: '18px' }}>No requests found</h3>
          <p style={{ color: 'var(--ink-soft)', maxWidth: '420px', margin: '0 auto 20px' }}>
            {activeFilter !== 'All'
              ? `You do not have any requests currently marked as "${activeFilter}".`
              : 'You have not submitted any service requests yet. Post a task to connect with local providers.'}
          </p>
          <Button variant="primary" onClick={() => onNavigate('submit-request')}>
            Submit a Request
          </Button>
        </div>
      ) : (
        <div className="requests-list">
          {filteredTasks.map((task) => {
            const taskId = task._id || task.id;
            const applicants = task.applicants || [];
            const pendingApplicants = applicants.filter((a) => a.status === 'pending');
            const interactionCount = applicants.length;

            return (
              <div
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
                    <span className="compact-category-tag">
                      <CategoryIcon category={task.category} size={13} />
                      <span>{task.category}</span>
                    </span>
                  </div>

                  <div className="compact-header-badges">
                    {task.status === 'Open' && (
                      task.isEditable ? (
                        <span className="editability-badge editable" title="Task details can be edited">
                          <AppIcon name="edit" size={11} />
                          <span>Editable</span>
                        </span>
                      ) : (
                        <span
                          className="editability-badge locked"
                          title={task.editRestrictionReason || 'Editing locked'}
                        >
                          <AppIcon name="lock" size={11} />
                          <span>Locked</span>
                        </span>
                      )
                    )}
                    <Badge status={task.status} />
                  </div>
                </div>

                <p className="compact-task-desc">
                  {task.description.length > 150
                    ? `${task.description.slice(0, 150)}...`
                    : task.description}
                </p>

                <div className="compact-card-footer">
                  <div className="compact-meta-group">
                    <div className="compact-meta-item">
                      <span className="compact-meta-budget">{formatINR(task.budget)}</span>
                    </div>
                    <div className="compact-meta-item">
                      <AppIcon name="location" size={13} />
                      <span>{task.location || 'Local / On site'}</span>
                    </div>
                    {task.deadline && (
                      <div className="compact-meta-item">
                        <AppIcon name="calendar" size={13} />
                        <span>Due {new Date(task.deadline).toLocaleDateString()}</span>
                      </div>
                    )}
                  </div>

                  <div className="compact-right-group">
                    {task.assignedTo ? (
                      <span className="compact-status-pill assigned">
                        <AppIcon name="verified" size={13} />
                        <span>Assigned: {task.assignedTo.name}</span>
                      </span>
                    ) : interactionCount > 0 ? (
                      <span className={`compact-status-pill interactions ${pendingApplicants.length > 0 ? 'has-pending' : ''}`}>
                        <AppIcon name="providers" size={13} />
                        <span>
                          {interactionCount} interaction{interactionCount === 1 ? '' : 's'}
                          {pendingApplicants.length > 0 ? ` (${pendingApplicants.length} pending)` : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="compact-status-pill none">
                        No applications yet
                      </span>
                    )}

                    <span className="view-details-arrow" aria-hidden="true">
                      <span>View details</span>
                      <AppIcon name="arrowRight" size={13} />
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
