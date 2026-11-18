import { useState, useEffect, useCallback } from 'react';
import './MyRequests.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';

const STATUS_FILTERS = ['All', 'Open', 'In Progress', 'Completed', 'Closed'];

export default function MyRequests({ onNavigate, showToast, onViewProviderProfile }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [activeFilter, setActiveFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'accept'|'reject', task, application }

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
  }, [loadTasks, user]);

  const handleUpdateStatus = async (taskId, newStatus) => {
    try {
      setActionInProgress(taskId);
      const res = await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      if (res && res.task) {
        showToast(`Task status updated to ${newStatus}`);
        await loadTasks();
      }
    } catch (err) {
      alert(`Status update failed: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleAcceptApplication = async (task, application) => {
    const taskId = task._id || task.id;
    const appId = application._id || application.id;
    try {
      setActionInProgress(`app-${appId}`);
      const res = await api.post(`/tasks/${taskId}/applications/${appId}/accept`);
      if (res && res.success) {
        showToast(res.message || `Assigned ${application.applicant?.name || 'provider'} to this task!`);
        await loadTasks();
      }
    } catch (err) {
      alert(`Could not accept application: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
    }
  };

  const handleRejectApplication = async (task, application) => {
    const taskId = task._id || task.id;
    const appId = application._id || application.id;
    try {
      setActionInProgress(`app-${appId}`);
      const res = await api.post(`/tasks/${taskId}/applications/${appId}/reject`);
      if (res && res.success) {
        showToast(res.message || 'Application declined.');
        await loadTasks();
      }
    } catch (err) {
      alert(`Could not reject application: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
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

      {/* Main List */}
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
            const hasApplicants = task.applicants && task.applicants.length > 0;

            return (
              <Card key={taskId} className="request-card">
                {/* Header */}
                <div className="request-header">
                  <div className="request-title-area">
                    <h3>{task.title}</h3>
                    <div className="request-meta-tags">
                      <span className="request-category-tag">🏷️ {task.category}</span>
                      <span className="request-date-tag">
                        Posted {new Date(task.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                  <Badge status={task.status} />
                </div>

                {/* Description */}
                <p className="request-body-desc">{task.description}</p>

                {/* Uploaded Task Photo */}
                {task.imageUrl && (
                  <div className="request-photo-banner">
                    <img
                      src={task.imageUrl}
                      alt={task.title}
                      className="request-photo-img"
                      onClick={() => setSelectedPhoto(task.imageUrl)}
                    />
                    <div className="request-photo-overlay" onClick={() => setSelectedPhoto(task.imageUrl)}>
                      <span>🔍 Click to expand photo</span>
                    </div>
                  </div>
                )}

                {/* Key Details Bar */}
                <div className="request-details-bar">
                  <div className="detail-item">
                    <span>Budget:</span>
                    <strong>{formatINR(task.budget)}</strong>
                  </div>
                  <div className="detail-item">
                    <span>Deadline:</span>
                    <strong>
                      {new Date(task.deadline).toLocaleDateString()} at{' '}
                      {new Date(task.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </strong>
                  </div>
                  <div className="detail-item">
                    <span>Location:</span>
                    <strong>{task.location || 'Local / On site'}</strong>
                  </div>
                </div>

                {/* Provider Status Section: Respecting Provider Role & Response State */}
                {task.assignedTo ? (
                  /* Accepted Provider Box */
                  <div className="assigned-provider-box">
                    <div className="provider-info-row">
                      <Avatar
                        initials={task.assignedTo.name?.slice(0, 2).toUpperCase()}
                        src={task.assignedTo.avatarUrl}
                        size={40}
                      />
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '14px' }}>
                          Provider: {task.assignedTo.name}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--teal)', fontWeight: 600 }}>
                          ✓ {task.assignedTo.name} accepted your request.
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--ink-soft)', marginTop: '2px' }}>
                          📞 {task.assignedTo.phone || 'Phone verified'} &bull; ✉️ {task.assignedTo.email}
                        </div>
                      </div>
                    </div>
                    <Badge status="accepted" />
                  </div>
                ) : hasApplicants ? (
                  /* Display All Active Provider Requests & Applications */
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {task.applicants.map((app) => {
                      const prov = app.applicant;
                      if (!prov) return null;
                      const provId = prov._id || prov.id;
                      const appId = app._id || app.id;
                      const provInitials = prov.name ? prov.name.slice(0, 2).toUpperCase() : 'SP';
                      const requestKind = app.requestType === 'direct_invitation'
                        ? 'Direct invitation'
                        : 'Public job application';
                      const isPending = app.status === 'pending';
                      const isProcessingThis = actionInProgress === `app-${appId}`;

                      let statusMessage = '';
                      if (app.status === 'pending') {
                        if (app.requestType === 'direct_invitation') {
                          statusMessage = `Waiting for ${prov.name} to respond to your request.`;
                        } else {
                          statusMessage = app.coverMessage
                            ? `Application: "${app.coverMessage}"`
                            : `Submitted an application to work on this task.`;
                        }
                      } else if (app.status === 'accepted') {
                        statusMessage = `${prov.name} accepted your request.`;
                      } else if (app.status === 'rejected') {
                        statusMessage = app.requestType === 'direct_invitation'
                          ? `${prov.name} declined the request.`
                          : 'Application declined.';
                      }

                      return (
                        <div
                          key={appId}
                          style={{
                            background: isPending ? 'var(--marigold-soft)' : '#FAF8F4',
                            border: '1px solid var(--line)',
                            borderRadius: '10px',
                            padding: '14px 18px',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '12px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '12px',
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                              <Avatar initials={provInitials} src={prov.avatarUrl} size={40} />
                              <div>
                                <div style={{ fontWeight: 600, fontSize: '15px' }}>
                                  Provider: {prov.name}
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--ink-soft)' }}>
                                  {requestKind}
                                </div>
                                <div
                                  style={{
                                    fontSize: '12px',
                                    color: isPending ? '#8A5A0A' : 'var(--ink-soft)',
                                    fontWeight: isPending ? 600 : 400,
                                    marginTop: '2px',
                                  }}
                                >
                                  {statusMessage}
                                </div>
                                {app.responseMessage && (
                                  <div style={{ fontSize: '12px', color: 'var(--ink-soft)', marginTop: '3px' }}>
                                    Response note: {app.responseMessage}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              {app.proposedPrice !== undefined && app.proposedPrice !== null && (
                                <span
                                  style={{
                                    fontFamily: 'IBM Plex Mono, monospace',
                                    fontWeight: 700,
                                    fontSize: '14px',
                                    color: 'var(--teal-dark)',
                                    background: '#fff',
                                    padding: '4px 8px',
                                    borderRadius: '6px',
                                    border: '1px solid var(--line)',
                                  }}
                                >
                                  Offer: {formatINR(app.proposedPrice)}
                                </span>
                              )}
                              <Badge status={app.status} />
                            </div>
                          </div>

                          {/* Action Buttons */}
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'flex-end',
                              alignItems: 'center',
                              flexWrap: 'wrap',
                              gap: '8px',
                              paddingTop: '4px',
                              borderTop: '1px solid rgba(0,0,0,0.05)',
                            }}
                          >
                            {onViewProviderProfile && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onViewProviderProfile(provId)}
                              >
                                View Profile
                              </Button>
                            )}

                            {isPending && task.status === 'Open' && !task.assignedTo && (
                              <>
                                <Button
                                  variant="danger-outline"
                                  size="sm"
                                  disabled={Boolean(actionInProgress)}
                                  onClick={() =>
                                    setConfirmModal({
                                      type: 'reject',
                                      task,
                                      application: app,
                                    })
                                  }
                                >
                                  {isProcessingThis ? 'Processing...' : 'Reject Application'}
                                </Button>
                                <Button
                                  variant="accent"
                                  size="sm"
                                  disabled={Boolean(actionInProgress)}
                                  onClick={() =>
                                    setConfirmModal({
                                      type: 'accept',
                                      task,
                                      application: app,
                                    })
                                  }
                                >
                                  {isProcessingThis ? 'Processing...' : '✓ Accept Application'}
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* No provider requested yet */
                  <div
                    style={{
                      background: 'var(--bg)',
                      borderRadius: '8px',
                      padding: '12px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <span style={{ fontSize: '13px', color: 'var(--ink-soft)' }}>
                      No service provider has been requested for this task yet.
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onNavigate('providers')}
                    >
                      Find a Provider &rarr;
                    </Button>
                  </div>
                )}

                {/* Card Footer Actions */}
                <div className="request-footer-actions">
                  {task.status === 'Open' && (
                    <Button
                      variant="danger-outline"
                      size="sm"
                      disabled={actionInProgress === taskId}
                      onClick={() => handleUpdateStatus(taskId, 'Closed')}
                    >
                      Cancel Request
                    </Button>
                  )}

                  {task.status === 'In Progress' && (
                    <Button
                      variant="accent"
                      size="sm"
                      disabled={actionInProgress === taskId}
                      onClick={() => handleUpdateStatus(taskId, 'Completed')}
                    >
                      ✓ Mark Task Completed
                    </Button>
                  )}

                  {task.status === 'Completed' && (
                    <span style={{ fontSize: '12px', color: 'var(--teal)', fontWeight: 600 }}>
                      ✓ Task successfully completed
                    </span>
                  )}

                  {task.status === 'Closed' && (
                    <span style={{ fontSize: '12px', color: 'var(--ink-soft)' }}>
                      Request cancelled
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Photo Lightbox Modal */}
      {selectedPhoto && (
        <div className="photo-lightbox-backdrop" onClick={() => setSelectedPhoto(null)}>
          <div className="photo-lightbox-modal" onClick={(e) => e.stopPropagation()}>
            <button
              className="lightbox-close-btn"
              onClick={() => setSelectedPhoto(null)}
              aria-label="Close"
            >
              ✕
            </button>
            <img src={selectedPhoto} alt="Full Task View" className="lightbox-full-img" />
          </div>
        </div>
      )}

      {/* Confirmation Dialog Modal for Accept / Reject */}
      {confirmModal && (
        <div className="photo-lightbox-backdrop" onClick={() => setConfirmModal(null)}>
          <Card
            className="confirmation-dialog-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '480px',
              width: '90%',
              padding: '24px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
              borderRadius: '12px',
              animation: 'fadeIn 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: confirmModal.type === 'accept' ? 'rgba(14, 92, 86, 0.12)' : 'rgba(217, 83, 79, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                }}
              >
                {confirmModal.type === 'accept' ? '🤝' : '⚠️'}
              </div>
              <h3 style={{ margin: 0, fontSize: '18px' }}>
                {confirmModal.type === 'accept'
                  ? 'Accept Service Provider Application?'
                  : 'Decline Service Provider Application?'}
              </h3>
            </div>

            <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
              {confirmModal.type === 'accept' ? (
                <>
                  Are you sure you want to assign{' '}
                  <strong>{confirmModal.application.applicant?.name}</strong> to{' '}
                  <em>"{confirmModal.task.title}"</em>?
                  <br />
                  <br />
                  <span style={{ fontSize: '12px', color: 'var(--teal-dark)' }}>
                    ℹ️ Accepting this provider will automatically update the task to "In Progress" and decline any other pending applications.
                  </span>
                </>
              ) : (
                <>
                  Are you sure you want to decline the application from{' '}
                  <strong>{confirmModal.application.applicant?.name}</strong> for{' '}
                  <em>"{confirmModal.task.title}"</em>?
                </>
              )}
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(actionInProgress)}
                onClick={() => setConfirmModal(null)}
              >
                Cancel
              </Button>
              {confirmModal.type === 'accept' ? (
                <Button
                  variant="accent"
                  size="sm"
                  disabled={Boolean(actionInProgress)}
                  onClick={() => handleAcceptApplication(confirmModal.task, confirmModal.application)}
                >
                  {actionInProgress ? 'Accepting...' : 'Yes, Accept Application'}
                </Button>
              ) : (
                <Button
                  variant="danger"
                  size="sm"
                  disabled={Boolean(actionInProgress)}
                  onClick={() => handleRejectApplication(confirmModal.task, confirmModal.application)}
                >
                  {actionInProgress ? 'Declining...' : 'Yes, Decline Application'}
                </Button>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
