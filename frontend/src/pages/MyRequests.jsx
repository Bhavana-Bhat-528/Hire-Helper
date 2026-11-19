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

const STATUS_FILTERS = ['Open', 'In Progress', 'Completed', 'Closed', 'All'];

export default function MyRequests({ onNavigate, showToast, onViewProviderProfile }) {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [activeFilter, setActiveFilter] = useState('Open');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'accept'|'reject'|'reopen', task, application }
  const [expandedTasks, setExpandedTasks] = useState(new Set());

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

  const toggleExpand = (taskId) => {
    setExpandedTasks((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  };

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

  const handleReopenTask = async (task) => {
    const taskId = task._id || task.id;
    try {
      setActionInProgress(`reopen-${taskId}`);
      const res = await api.post(`/tasks/${taskId}/reopen`);
      if (res && res.success) {
        showToast(res.message || 'Task reopened successfully!');
        await loadTasks();
      }
    } catch (err) {
      alert(`Could not reopen task: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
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
            const isExpanded = expandedTasks.has(taskId);
            const applicants = task.applicants || [];
            const hasApplicants = applicants.length > 0;
            const pendingApplicants = applicants.filter((a) => a.status === 'pending');
            const interactionCount = applicants.length;

            return (
              <Card
                key={taskId}
                className={`request-card ${isExpanded ? 'is-expanded' : 'is-collapsed'}`}
              >
                {/* Collapsed Header / Summary View */}
                <div
                  className="request-card-summary"
                  onClick={() => toggleExpand(taskId)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleExpand(taskId);
                    }
                  }}
                >
                  <div className="request-header">
                    <div className="request-title-area">
                      <div className="request-title-row">
                        <h3>{task.title}</h3>
                        <span className="request-category-tag">🏷️ {task.category}</span>
                      </div>
                      <div className="request-meta-tags">
                        <span className="request-date-tag">
                          Posted {new Date(task.createdAt).toLocaleDateString()}
                        </span>
                        <span className="request-budget-tag">
                          💰 <strong>{formatINR(task.budget)}</strong>
                        </span>
                        <span className="request-location-tag">
                          📍 {task.location || 'Local / On site'}
                        </span>
                      </div>
                    </div>

                    <div className="request-header-right" onClick={(e) => e.stopPropagation()}>
                      <Badge status={task.status} />

                      {task.status === 'Closed' && !isExpanded && (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={actionInProgress === `reopen-${taskId}`}
                          onClick={() => setConfirmModal({ type: 'reopen', task })}
                        >
                          {actionInProgress === `reopen-${taskId}` ? 'Reopening...' : '🔄 Reopen Task'}
                        </Button>
                      )}

                      <button
                        type="button"
                        className="expand-toggle-btn"
                        onClick={() => toggleExpand(taskId)}
                        aria-label={isExpanded ? 'Collapse task details' : 'Expand task details'}
                      >
                        <span>{isExpanded ? 'Hide Details' : 'View Details'}</span>
                        <svg
                          className={`chevron-icon ${isExpanded ? 'is-open' : ''}`}
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="6 9 12 15 18 9" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {/* Short Summary Description (collapsed) */}
                  <p className="request-short-desc">
                    {task.description.length > 130
                      ? `${task.description.slice(0, 130)}...`
                      : task.description}
                  </p>

                  {/* Summary Bar */}
                  <div className="request-summary-bar">
                    <div className="summary-pill">
                      {task.assignedTo ? (
                        <span style={{ color: 'var(--teal)', fontWeight: 600 }}>
                          ✓ Assigned: {task.assignedTo.name}
                        </span>
                      ) : interactionCount > 0 ? (
                        <span style={{ color: pendingApplicants.length > 0 ? '#8A5A0A' : 'var(--ink)' }}>
                          👥 {interactionCount} provider interaction{interactionCount === 1 ? '' : 's'}
                          {pendingApplicants.length > 0 ? ` (${pendingApplicants.length} pending)` : ''}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--ink-soft)' }}>
                          No provider applications yet
                        </span>
                      )}
                    </div>
                    {task.imageUrl && (
                      <span className="summary-photo-tag">📷 Photo attached</span>
                    )}
                  </div>
                </div>

                {/* Expanded Details Section */}
                {isExpanded && (
                  <div className="request-card-details">
                    {/* Full Description */}
                    <div className="expanded-desc-section">
                      <h4 className="section-label">Task Description</h4>
                      <p className="request-body-desc">{task.description}</p>
                    </div>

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
                        <span>Preferred Deadline:</span>
                        <strong>
                          {new Date(task.deadline).toLocaleDateString()} at{' '}
                          {new Date(task.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </strong>
                      </div>
                      <div className="detail-item">
                        <span>Location:</span>
                        <strong>{task.location || 'Local / On site'}</strong>
                      </div>
                      <div className="detail-item">
                        <span>Category:</span>
                        <strong>{task.category}</strong>
                      </div>
                    </div>

                    {/* Provider Interactions Section */}
                    <div className="provider-interactions-section">
                      <h4 className="section-label">Provider Interactions</h4>

                      {/* Assigned Provider Box */}
                      {task.assignedTo && (
                        <div className="assigned-provider-box">
                          <div className="provider-info-row">
                            <Avatar
                              initials={task.assignedTo.name?.slice(0, 2).toUpperCase()}
                              src={task.assignedTo.avatarUrl}
                              size={44}
                            />
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '15px' }}>
                                Assigned Provider: {task.assignedTo.name}
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--teal)', fontWeight: 600, marginTop: '2px' }}>
                                ✓ {task.assignedTo.name} accepted your request and is assigned to this task.
                              </div>
                              <div style={{ fontSize: '12px', color: 'var(--ink-soft)', marginTop: '4px' }}>
                                📞 {task.assignedTo.phone || 'Phone verified'} &bull; ✉️ {task.assignedTo.email}
                              </div>
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            {onViewProviderProfile && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onViewProviderProfile(task.assignedTo._id || task.assignedTo.id)}
                              >
                                View Profile
                              </Button>
                            )}
                            <Badge status="accepted" />
                          </div>
                        </div>
                      )}

                      {/* List of Applications & Requests */}
                      {hasApplicants ? (
                        <div className="interactions-list">
                          {applicants.map((app) => {
                            const prov = app.applicant;
                            if (!prov) return null;
                            const provId = prov._id || prov.id;
                            const appId = app._id || app.id;
                            const provInitials = prov.name ? prov.name.slice(0, 2).toUpperCase() : 'SP';
                            const isIncoming = app.requestType === 'worker_application';
                            const isPending = app.status === 'pending';
                            const isProcessingThis = actionInProgress === `app-${appId}`;

                            return (
                              <div
                                key={appId}
                                className={`interaction-item-card ${isIncoming ? 'is-incoming' : 'is-outgoing'} ${isPending ? 'is-pending' : ''}`}
                              >
                                <div className="interaction-direction-badge">
                                  {isIncoming ? (
                                    <span className="direction-pill incoming">
                                      📥 Incoming Application from Provider
                                    </span>
                                  ) : (
                                    <span className="direction-pill outgoing">
                                      📤 Outgoing Request to Provider
                                    </span>
                                  )}
                                </div>

                                <div className="interaction-main-row">
                                  <div className="interaction-provider-info">
                                    <Avatar initials={provInitials} src={prov.avatarUrl} size={42} />
                                    <div>
                                      <div style={{ fontWeight: 600, fontSize: '15px' }}>
                                        Provider: {prov.name}
                                      </div>
                                      <div className="interaction-status-desc">
                                        {isPending ? (
                                          isIncoming ? (
                                            app.coverMessage
                                              ? `Cover Note: "${app.coverMessage}"`
                                              : 'Submitted an application to work on this task.'
                                          ) : (
                                            `Waiting for ${prov.name} to respond.`
                                          )
                                        ) : app.status === 'accepted' ? (
                                          `${prov.name} accepted the task.`
                                        ) : isIncoming ? (
                                          'You declined this application.'
                                        ) : (
                                          `${prov.name} declined your request.`
                                        )}
                                      </div>
                                      {app.responseMessage && (
                                        <div className="interaction-response-note">
                                          Response note: {app.responseMessage}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  <div className="interaction-meta-col">
                                    {app.proposedPrice !== undefined && app.proposedPrice !== null && (
                                      <span className="interaction-price-badge">
                                        {isIncoming ? 'Offer: ' : 'Budget: '}
                                        {formatINR(app.proposedPrice)}
                                      </span>
                                    )}
                                    <Badge status={app.status} />
                                  </div>
                                </div>

                                {/* Action Buttons */}
                                <div className="interaction-actions-row">
                                  {onViewProviderProfile && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => onViewProviderProfile(provId)}
                                    >
                                      View Profile
                                    </Button>
                                  )}

                                  {/* ONLY display Accept/Reject for INCOMING applications that are pending */}
                                  {isIncoming && isPending && task.status === 'Open' && !task.assignedTo && (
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
                      ) : !task.assignedTo ? (
                        <div className="no-interactions-box">
                          <span>No service provider has been requested or applied for this task yet.</span>
                          {task.status === 'Open' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => onNavigate('providers')}
                            >
                              Find a Provider &rarr;
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </div>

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
                        <span style={{ fontSize: '13px', color: 'var(--teal)', fontWeight: 600 }}>
                          ✓ Task successfully completed
                        </span>
                      )}

                      {task.status === 'Closed' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <span style={{ fontSize: '13px', color: 'var(--ink-soft)' }}>
                            Request cancelled / closed
                          </span>
                          <Button
                            variant="primary"
                            size="sm"
                            disabled={actionInProgress === `reopen-${taskId}`}
                            onClick={() => setConfirmModal({ type: 'reopen', task })}
                          >
                            {actionInProgress === `reopen-${taskId}` ? 'Reopening...' : '🔄 Reopen Task'}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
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

      {/* Confirmation Dialog Modal for Accept / Reject / Reopen */}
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
            {confirmModal.type === 'reopen' ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'rgba(14, 92, 86, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '20px',
                    }}
                  >
                    🔄
                  </div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Reopen Closed Task?</h3>
                </div>

                <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
                  Are you sure you want to reopen <strong>"{confirmModal.task.title}"</strong>?
                  <br />
                  <br />
                  <span style={{ fontSize: '12px', color: 'var(--teal-dark)' }}>
                    ℹ️ The task status will be set back to "Open" and it will appear in your Open requests list, allowing providers to apply and be contacted. Existing history is preserved.
                  </span>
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
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={Boolean(actionInProgress)}
                    onClick={() => handleReopenTask(confirmModal.task)}
                  >
                    {actionInProgress ? 'Reopening...' : 'Yes, Reopen Task'}
                  </Button>
                </div>
              </>
            ) : (
              <>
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
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
