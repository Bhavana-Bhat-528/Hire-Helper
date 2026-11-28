import { useState, useEffect, useCallback } from 'react';
import './TaskDetails.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import TaskReviewCard from '../components/tasks/TaskReviewCard.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';

export default function TaskDetails({ taskId, showToast, onNavigate, onViewProviderProfile }) {
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'accept'|'reject'|'cancel'|'reopen', application }

  const loadTask = useCallback(async ({ silent = false } = {}) => {
    if (!taskId) return;
    try {
      if (!silent) setLoading(true);
      setError(null);
      const data = await api.get(`/tasks/${taskId}`);
      if (data && data.task) {
        setTask(data.task);
      } else {
        setError('Task details not found.');
      }
    } catch (err) {
      console.error('Error fetching task details:', err);
      setError(err.message || 'Could not load task details.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadTask();
    const handleSync = () => loadTask({ silent: true });
    window.addEventListener('hire-helper:sync', handleSync);
    return () => window.removeEventListener('hire-helper:sync', handleSync);
  }, [loadTask]);

  // Handle task status transitions (e.g. Cancel to Closed, Mark Completed)
  const handleUpdateStatus = async (newStatus) => {
    try {
      setActionInProgress('status');
      const res = await api.patch(`/tasks/${taskId}/status`, { status: newStatus });
      if (res && res.task) {
        showToast(`Task status updated to ${newStatus}`);
        await loadTask();
      }
    } catch (err) {
      alert(`Status update failed: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
    }
  };

  // Handle reopening a closed task
  const handleReopenTask = async () => {
    try {
      setActionInProgress('reopen');
      const res = await api.post(`/tasks/${taskId}/reopen`);
      if (res && res.success) {
        showToast(res.message || 'Task reopened successfully!');
        await loadTask();
      }
    } catch (err) {
      alert(`Could not reopen task: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
    }
  };

  // Accept incoming provider application
  const handleAcceptApplication = async (application) => {
    const appId = application._id || application.id;
    try {
      setActionInProgress(`app-${appId}`);
      const res = await api.post(`/tasks/${taskId}/applications/${appId}/accept`);
      if (res && res.success) {
        showToast(res.message || `Assigned ${application.applicant?.name || 'provider'} to this task!`);
        await loadTask();
      }
    } catch (err) {
      alert(`Could not accept application: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
    }
  };

  // Reject incoming provider application
  const handleRejectApplication = async (application) => {
    const appId = application._id || application.id;
    try {
      setActionInProgress(`app-${appId}`);
      const res = await api.post(`/tasks/${taskId}/applications/${appId}/reject`);
      if (res && res.success) {
        showToast(res.message || 'Application declined.');
        await loadTask();
      }
    } catch (err) {
      alert(`Could not reject application: ${err.message}`);
    } finally {
      setActionInProgress(null);
      setConfirmModal(null);
    }
  };

  if (loading) {
    return (
      <div className="task-details-container">
        <button className="back-nav-btn" onClick={() => onNavigate('my-requests')}>
          &larr; Back to My Requests
        </button>
        <Card style={{ padding: '60px 24px', textAlign: 'center', color: 'var(--ink-soft)' }}>
          <p>Loading task details from server...</p>
        </Card>
      </div>
    );
  }

  if (error || !task) {
    return (
      <div className="task-details-container">
        <button className="back-nav-btn" onClick={() => onNavigate('my-requests')}>
          &larr; Back to My Requests
        </button>
        <Card style={{ padding: '48px 24px', textAlign: 'center' }}>
          <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error || 'Task not found'}</p>
          <Button variant="outline" size="sm" onClick={() => onNavigate('my-requests')}>
            Return to My Requests
          </Button>
        </Card>
      </div>
    );
  }

  const applicants = task.applicants || [];
  const hasApplicants = applicants.length > 0;
  const isAssigned = Boolean(task.assignedTo);

  return (
    <div className="task-details-container">
      {/* Top Navigation */}
      <div className="task-details-top-nav">
        <button className="back-nav-btn" onClick={() => onNavigate('my-requests')}>
          &larr; Back to My Requests
        </button>
      </div>

      {/* Main Hero Card */}
      <Card className="task-details-hero">
        <div className="task-hero-top">
          <div className="task-hero-title-area">
            <div className="task-title-row">
              <h2>{task.title}</h2>
              <span className="task-category-pill">🏷️ {task.category}</span>
            </div>
            <div className="task-hero-meta">
              <span className="task-meta-item">
                📅 Posted {new Date(task.createdAt).toLocaleDateString()} at{' '}
                {new Date(task.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <span className="task-meta-item">
                📍 <strong>{task.location || 'Local / On site'}</strong>
              </span>
            </div>
          </div>

          <div className="task-hero-actions">
            <Badge status={task.status} />

            {task.status === 'Open' && (
              <Button
                variant="danger-outline"
                size="sm"
                disabled={Boolean(actionInProgress)}
                onClick={() => setConfirmModal({ type: 'cancel' })}
              >
                Cancel Request
              </Button>
            )}

            {task.status === 'Closed' && (
              <Button
                variant="primary"
                size="sm"
                disabled={Boolean(actionInProgress)}
                onClick={() => setConfirmModal({ type: 'reopen' })}
              >
                {actionInProgress === 'reopen' ? 'Reopening...' : '🔄 Reopen Task'}
              </Button>
            )}
          </div>
        </div>

        {/* Key Metrics Grid */}
        <div className="task-key-details-grid">
          <div className="key-detail-box">
            <span className="key-detail-label">Estimated Budget</span>
            <span className="key-detail-value budget">{formatINR(task.budget)}</span>
          </div>
          <div className="key-detail-box">
            <span className="key-detail-label">Service Location</span>
            <span className="key-detail-value">{task.location || 'Local / On site'}</span>
          </div>
          <div className="key-detail-box">
            <span className="key-detail-label">Preferred Deadline</span>
            <span className="key-detail-value" style={{ fontSize: '14px' }}>
              {new Date(task.deadline).toLocaleDateString()} at{' '}
              {new Date(task.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
          <div className="key-detail-box">
            <span className="key-detail-label">Interactions</span>
            <span className="key-detail-value" style={{ fontSize: '14px' }}>
              {isAssigned
                ? 'Provider Assigned'
                : `${applicants.length} interaction${applicants.length === 1 ? '' : 's'}`}
            </span>
          </div>
        </div>
      </Card>

      {/* Task Description & Attachments Section */}
      <Card className="task-details-section">
        <div className="task-section-header">
          <h3>Task Description & Details</h3>
        </div>

        <p className="task-full-desc">{task.description}</p>

        {task.imageUrl && (
          <div>
            <span className="key-detail-label" style={{ display: 'block', marginBottom: '8px' }}>
              Attached Photo
            </span>
            <div
              className="task-details-photo-box"
              onClick={() => setSelectedPhoto(task.imageUrl)}
              title="Click to zoom image"
            >
              <img src={task.imageUrl} alt={task.title} className="task-details-photo-img" />
              <div className="task-details-photo-overlay">
                <span>🔍 Click to expand photo</span>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Service Providers & Applications Section */}
      <Card className="task-details-section">
        <div className="task-section-header">
          <h3>Service Providers & Applications</h3>
          <span className="section-count">
            {isAssigned ? '1 Assigned' : `${applicants.length} total`}
          </span>
        </div>

        {/* Spotlight on Assigned Provider */}
        {task.assignedTo && (
          <div className="assigned-provider-spotlight">
            <div className="assigned-provider-left">
              <Avatar
                initials={task.assignedTo.name?.slice(0, 2).toUpperCase()}
                src={task.assignedTo.avatarUrl}
                size={54}
              />
              <div>
                <div className="assigned-provider-title">
                  Assigned Provider: {task.assignedTo.name}
                </div>
                <div className="assigned-provider-sub">
                  ✓ Confirmed and assigned to perform this work.
                </div>
                <div className="assigned-provider-contacts">
                  <span>📞 {task.assignedTo.phone || 'Phone verified'}</span>
                  <span>✉️ {task.assignedTo.email}</span>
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

        {/* All Applications & Outgoing Requests */}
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
                  className={`interaction-card ${isIncoming ? 'incoming' : 'outgoing'}`}
                >
                  <div className="interaction-card-header">
                    <span className={`interaction-direction-pill ${isIncoming ? 'incoming' : 'outgoing'}`}>
                      {isIncoming ? '📥 Incoming Application from Provider' : '📤 Outgoing Request to Provider'}
                    </span>
                    <Badge status={app.status} />
                  </div>

                  <div className="interaction-body-row">
                    <div className="interaction-provider-profile">
                      <Avatar initials={provInitials} src={prov.avatarUrl} size={44} />
                      <div>
                        <div className="interaction-provider-name">Provider: {prov.name}</div>
                        <div className="interaction-date">
                          Requested / Applied {new Date(app.createdAt).toLocaleDateString()} at{' '}
                          {new Date(app.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>

                        {/* Application / Request Note */}
                        {isIncoming ? (
                          app.coverMessage ? (
                            <div className="interaction-message-box">
                              <strong>Application Note:</strong> "{app.coverMessage}"
                            </div>
                          ) : (
                            <div className="interaction-message-box">
                              Submitted an application expressing interest in this task.
                            </div>
                          )
                        ) : (
                          <div className="interaction-message-box">
                            {isPending
                              ? `You sent an invitation to ${prov.name}. Waiting for their response.`
                              : app.status === 'accepted'
                                ? `${prov.name} accepted your invitation.`
                                : `${prov.name} declined your invitation.`}
                          </div>
                        )}

                        {/* Provider response message if available */}
                        {app.responseMessage && (
                          <div className="interaction-response-box">
                            Provider response note: "{app.responseMessage}"
                          </div>
                        )}
                      </div>
                    </div>

                    {app.proposedPrice !== undefined && app.proposedPrice !== null && (
                      <div className="interaction-price-tag">
                        {isIncoming ? 'Offer: ' : 'Budget: '}
                        {formatINR(app.proposedPrice)}
                      </div>
                    )}
                  </div>

                  {/* Actions Row */}
                  <div className="interaction-card-actions">
                    {onViewProviderProfile && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onViewProviderProfile(provId)}
                      >
                        View Profile
                      </Button>
                    )}

                    {/* ONLY display Accept/Reject for INCOMING pending applications */}
                    {isIncoming && isPending && task.status === 'Open' && !task.assignedTo && (
                      <>
                        <Button
                          variant="danger-outline"
                          size="sm"
                          disabled={Boolean(actionInProgress)}
                          onClick={() => setConfirmModal({ type: 'reject', application: app })}
                        >
                          {isProcessingThis ? 'Processing...' : 'Decline Application'}
                        </Button>
                        <Button
                          variant="accent"
                          size="sm"
                          disabled={Boolean(actionInProgress)}
                          onClick={() => setConfirmModal({ type: 'accept', application: app })}
                        >
                          {isProcessingThis ? 'Processing...' : '✓ Accept Application'}
                        </Button>
                      </>
                    )}

                    {/* If outgoing request was declined, offer a convenient action to contact others */}
                    {!isIncoming && app.status === 'rejected' && task.status === 'Open' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => onNavigate('providers')}
                      >
                        Find Another Provider &rarr;
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : !task.assignedTo ? (
          <div className="no-interactions-card">
            <p>No service providers have applied or been requested for this task yet.</p>
            {task.status === 'Open' && (
              <Button variant="accent" size="sm" onClick={() => onNavigate('providers')}>
                Browse Service Providers &rarr;
              </Button>
            )}
          </div>
        ) : null}
      </Card>

      {/* Two-Stage Verification / Review Section */}
      {task.status === 'Awaiting Review' && (
        <TaskReviewCard
          task={task}
          onCompleted={async (res) => {
            if (showToast) showToast(res?.message || 'Job Successfully Completed!');
            await loadTask({ silent: true });
          }}
        />
      )}

      {task.status === 'Completed' && task.review && (
        <Card style={{ padding: '20px 24px', marginBottom: '20px', background: '#F6F9F8', border: '1px solid #DCE7E4' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
            <strong style={{ color: 'var(--teal-dark)' }}>Your Submitted Review</strong>
            <span style={{ color: '#F59E0B', fontSize: '18px', letterSpacing: '2px' }}>
              {'★'.repeat(task.review.rating)}{'☆'.repeat(5 - task.review.rating)}
            </span>
          </div>
          {task.review.comment && (
            <p style={{ margin: 0, fontSize: '14px', color: 'var(--ink)' }}>{task.review.comment}</p>
          )}
        </Card>
      )}

      {/* Task Bottom Management Bar */}
      <div className="task-bottom-management-bar">
        <div className="task-bottom-status-hint">
          {task.status === 'Open' && 'This task is active and open for service provider applications.'}
          {task.status === 'Assigned' && (
            task.verification?.stage === 'START_OTP_PENDING'
              ? 'Provider arrived and requested Start OTP. Check your Notifications to share the 6-digit code.'
              : 'Provider assigned. Waiting for Start OTP verification when work begins.'
          )}
          {task.status === 'In Progress' && (
            task.verification?.stage === 'COMPLETION_OTP_PENDING'
              ? 'Provider requested Completion OTP. Check your Notifications to share the 6-digit code.'
              : 'Work is in progress. Completion will be verified with a Completion OTP.'
          )}
          {task.status === 'Awaiting Review' && 'Completion OTP verified! Submit your review above or complete without review to close this job.'}
          {task.status === 'Completed' && 'Job Successfully Completed! No further actions are needed.'}
          {task.status === 'Closed' && 'This request was closed/cancelled. You can reopen it whenever needed.'}
        </div>

        <div className="task-bottom-actions-group">
          {task.status === 'Open' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onNavigate('providers')}
              >
                Find More Providers
              </Button>
              <Button
                variant="danger-outline"
                size="sm"
                disabled={Boolean(actionInProgress)}
                onClick={() => setConfirmModal({ type: 'cancel' })}
              >
                Cancel Request
              </Button>
            </>
          )}

          {task.status === 'In Progress' && (
            <Button
              variant="accent"
              size="sm"
              disabled={Boolean(actionInProgress)}
              onClick={() => setConfirmModal({ type: 'complete' })}
            >
              ✓ Mark Task Completed
            </Button>
          )}

          {task.status === 'Closed' && (
            <Button
              variant="primary"
              size="sm"
              disabled={Boolean(actionInProgress)}
              onClick={() => setConfirmModal({ type: 'reopen' })}
            >
              {actionInProgress === 'reopen' ? 'Reopening...' : '🔄 Reopen Task'}
            </Button>
          )}
        </div>
      </div>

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
            <img src={selectedPhoto} alt="Task View" className="lightbox-full-img" />
          </div>
        </div>
      )}

      {/* Confirmation Dialog Modals */}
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
            {/* Modal: Reopen */}
            {confirmModal.type === 'reopen' && (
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
                  Are you sure you want to reopen <strong>"{task.title}"</strong>?
                  <br /><br />
                  <span style={{ fontSize: '12px', color: 'var(--teal-dark)' }}>
                    ℹ️ The task status will be set back to "Open" and it will become eligible for further provider interactions. Existing request history will be preserved.
                  </span>
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <Button variant="outline" size="sm" onClick={() => setConfirmModal(null)}>
                    Cancel
                  </Button>
                  <Button variant="primary" size="sm" onClick={handleReopenTask}>
                    {actionInProgress === 'reopen' ? 'Reopening...' : 'Yes, Reopen Task'}
                  </Button>
                </div>
              </>
            )}

            {/* Modal: Cancel Open Task */}
            {confirmModal.type === 'cancel' && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'rgba(217, 83, 79, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '20px',
                    }}
                  >
                    ⚠️
                  </div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Cancel Service Request?</h3>
                </div>
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
                  Are you sure you want to cancel <strong>"{task.title}"</strong>?
                  <br /><br />
                  This will change the task status to <em>Closed</em>. You can reopen it at any time.
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <Button variant="outline" size="sm" onClick={() => setConfirmModal(null)}>
                    Keep Task Open
                  </Button>
                  <Button variant="danger" size="sm" onClick={() => handleUpdateStatus('Closed')}>
                    Yes, Cancel Request
                  </Button>
                </div>
              </>
            )}

            {/* Modal: Accept Application */}
            {confirmModal.type === 'accept' && confirmModal.application && (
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
                    🤝
                  </div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Accept Provider Application?</h3>
                </div>
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
                  Are you sure you want to assign{' '}
                  <strong>{confirmModal.application.applicant?.name}</strong> to{' '}
                  <em>"{task.title}"</em>?
                  <br /><br />
                  <span style={{ fontSize: '12px', color: 'var(--teal-dark)' }}>
                    ℹ️ Accepting this provider will automatically update the task to "In Progress" and decline any other pending applications.
                  </span>
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <Button variant="outline" size="sm" onClick={() => setConfirmModal(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => handleAcceptApplication(confirmModal.application)}
                  >
                    Yes, Accept Application
                  </Button>
                </div>
              </>
            )}

            {/* Modal: Reject Application */}
            {confirmModal.type === 'reject' && confirmModal.application && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '50%',
                      background: 'rgba(217, 83, 79, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '20px',
                    }}
                  >
                    ⚠️
                  </div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Decline Provider Application?</h3>
                </div>
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
                  Are you sure you want to decline the application from{' '}
                  <strong>{confirmModal.application.applicant?.name}</strong> for{' '}
                  <em>"{task.title}"</em>?
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                  <Button variant="outline" size="sm" onClick={() => setConfirmModal(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => handleRejectApplication(confirmModal.application)}
                  >
                    Yes, Decline Application
                  </Button>
                </div>
              </>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
