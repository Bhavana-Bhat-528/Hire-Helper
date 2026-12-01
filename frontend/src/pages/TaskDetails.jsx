import { useState, useEffect, useCallback } from 'react';
import './TaskDetails.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Badge from '../components/common/Badge/Badge.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import Input from '../components/common/Input/Input.jsx';
import TaskReviewCard from '../components/tasks/TaskReviewCard.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';
import { CategoryIcon } from '../utils/categoryIcons.jsx';

export default function TaskDetails({ taskId, showToast, onNavigate, onViewProviderProfile }) {
  const [task, setTask] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null); // { type: 'accept'|'reject'|'cancel'|'reopen', application }
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editFormData, setEditFormData] = useState({
    title: '',
    description: '',
    category: 'Cleaning',
    budget: '',
    deadline: '',
    location: '',
    serviceTime: '',
  });
  const [editErrors, setEditErrors] = useState({});
  const [editServerError, setEditServerError] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const handleOpenEditModal = () => {
    if (!task) return;
    let deadlineStr = '';
    if (task.deadline) {
      try {
        const d = new Date(task.deadline);
        const pad = (n) => String(n).padStart(2, '0');
        deadlineStr = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      } catch (e) {
        deadlineStr = '';
      }
    }
    setEditFormData({
      title: task.title || '',
      description: task.description || '',
      category: task.category || 'Other',
      budget: task.budget !== undefined ? task.budget : '',
      deadline: deadlineStr,
      location: task.location || '',
      serviceTime: task.serviceTime || '',
    });
    setEditErrors({});
    setEditServerError(null);
    setIsEditModalOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setEditServerError(null);

    const errors = {};
    if (!editFormData.title?.trim()) {
      errors.title = 'Title cannot be empty';
    }
    if (!editFormData.description?.trim()) {
      errors.description = 'Description cannot be empty';
    }
    if (
      editFormData.budget === '' ||
      editFormData.budget === null ||
      isNaN(Number(editFormData.budget)) ||
      Number(editFormData.budget) < 0
    ) {
      errors.budget = 'Please enter a valid budget in ₹ INR (non-negative)';
    }
    if (!editFormData.deadline) {
      errors.deadline = 'Preferred completion deadline is required';
    } else {
      const d = new Date(editFormData.deadline);
      if (isNaN(d.getTime()) || d.getTime() <= Date.now()) {
        errors.deadline = 'Deadline must be a future date and time';
      }
    }
    if (!editFormData.location?.trim()) {
      errors.location = 'Service location is required';
    }

    if (Object.keys(errors).length > 0) {
      setEditErrors(errors);
      return;
    }

    try {
      setSavingEdit(true);
      const payload = {
        title: editFormData.title.trim(),
        description: editFormData.description.trim(),
        category: editFormData.category,
        budget: Number(editFormData.budget),
        deadline: new Date(editFormData.deadline).toISOString(),
        location: editFormData.location.trim(),
        serviceTime: (editFormData.serviceTime || '').trim(),
      };

      const updateMethod = api.put ? api.put : api.patch;
      const res = await updateMethod(`/tasks/${taskId}`, payload);
      if (res && res.task) {
        if (showToast) showToast('Task updated successfully!');
        setTask(res.task);
        setIsEditModalOpen(false);
      }
    } catch (err) {
      console.error('Task update error:', err);
      setEditServerError(err.message || 'Failed to update task.');
    } finally {
      setSavingEdit(false);
    }
  };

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
          <AppIcon name="arrowLeft" size={14} />
          <span>Back to My Requests</span>
        </button>
      </div>

      {/* Main Hero Card */}
      <Card className="task-details-hero">
        <div className="task-hero-top">
          <div className="task-hero-title-area">
            <div className="task-title-row">
              <h2>{task.title}</h2>
              <span className="task-category-pill">
                <CategoryIcon category={task.category} size={13} />
                <span>{task.category}</span>
              </span>
            </div>
            <div className="task-hero-meta">
              <span className="task-meta-item">
                <AppIcon name="calendar" size={13} />
                <span>
                  Posted {new Date(task.createdAt).toLocaleDateString()} at{' '}
                  {new Date(task.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </span>
              <span className="task-meta-item">
                <AppIcon name="location" size={13} />
                <strong>{task.location || 'Local / On site'}</strong>
              </span>
            </div>
          </div>

          <div className="task-hero-actions">
            <Badge status={task.status} />

            {task.status === 'Open' && (
              <>
                {task.isEditable ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleOpenEditModal}
                    disabled={Boolean(actionInProgress)}
                  >
                    <AppIcon name="edit" size={13} />
                    <span>Edit Task</span>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled
                    title={task.editRestrictionReason || 'Editing is restricted'}
                  >
                    <AppIcon name="lock" size={13} />
                    <span>Edit Locked</span>
                  </Button>
                )}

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

            {task.status === 'Closed' && (
              <Button
                variant="primary"
                size="sm"
                disabled={Boolean(actionInProgress)}
                onClick={() => setConfirmModal({ type: 'reopen' })}
              >
                <AppIcon name="reopen" size={13} />
                <span>{actionInProgress === 'reopen' ? 'Reopening...' : 'Reopen Task'}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Edit Restriction Explanation Banner */}
        {!task.isEditable && task.editRestrictionReason && task.status === 'Open' && (
          <div className="task-restriction-banner">
            <AppIcon name="info" size={15} className="restriction-banner-icon" />
            <div className="restriction-banner-text">
              <strong>Task Editing Unavailable:</strong> {task.editRestrictionReason}
            </div>
          </div>
        )}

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
                <AppIcon name="zoomIn" size={14} />
                <span>Click to expand photo</span>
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
                  <AppIcon name="verified" size={13} />
                  <span>Confirmed and assigned to perform this work.</span>
                </div>
                <div className="assigned-provider-contacts">
                  <span><AppIcon name="phone" size={12} /> {task.assignedTo.phone || 'Phone verified'}</span>
                  <span><AppIcon name="email" size={12} /> {task.assignedTo.email}</span>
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

        {/* Agreed Contract Terms Spotlight */}
        {task.assignedTo && (
          <div className="agreed-terms-spotlight">
            <div className="agreed-terms-header">
              <AppIcon name="lock" size={16} className="terms-lock-icon" />
              <div>
                <strong className="terms-heading">Agreed Contract Terms</strong>
                <span className="terms-subheading">
                  Binding agreement established upon provider assignment. Details cannot be modified.
                </span>
              </div>
            </div>
            <div className="agreed-terms-grid">
              <div className="agreed-term-item">
                <span className="agreed-term-label">Agreed Cost</span>
                <span className="agreed-term-value highlight">{formatINR(task.agreedTerms?.agreedCost ?? task.budget)}</span>
              </div>
              <div className="agreed-term-item">
                <span className="agreed-term-label">Service Location</span>
                <span className="agreed-term-value">{task.agreedTerms?.location || task.location || 'Local / On site'}</span>
              </div>
              <div className="agreed-term-item">
                <span className="agreed-term-label">Service Date</span>
                <span className="agreed-term-value">
                  {new Date(task.agreedTerms?.serviceDate || task.deadline).toLocaleDateString()}
                </span>
              </div>
              <div className="agreed-term-item">
                <span className="agreed-term-label">Service Time</span>
                <span className="agreed-term-value">
                  {task.agreedTerms?.serviceTime ||
                    (task.deadline
                      ? new Date(task.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : 'Agreed time')}
                </span>
              </div>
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
                      {isIncoming ? (
                        <>
                          <AppIcon name="incoming" size={12} />
                          <span>Incoming Application from Provider</span>
                        </>
                      ) : (
                        <>
                          <AppIcon name="outgoing" size={12} />
                          <span>Outgoing Request to Provider</span>
                        </>
                      )}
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
                          <AppIcon name="check" size={13} />
                          <span>{isProcessingThis ? 'Processing...' : 'Accept Application'}</span>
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
              {task.isEditable && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleOpenEditModal}
                  disabled={Boolean(actionInProgress)}
                >
                  <AppIcon name="edit" size={13} />
                  <span>Edit Task Details</span>
                </Button>
              )}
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
              <AppIcon name="check" size={13} />
              <span>Mark Task Completed</span>
            </Button>
          )}

          {task.status === 'Closed' && (
            <Button
              variant="primary"
              size="sm"
              disabled={Boolean(actionInProgress)}
              onClick={() => setConfirmModal({ type: 'reopen' })}
            >
              <AppIcon name="reopen" size={13} />
              <span>{actionInProgress === 'reopen' ? 'Reopening...' : 'Reopen Task'}</span>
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
              <AppIcon name="close" size={15} />
            </button>
            <img src={selectedPhoto} alt="Task View" className="lightbox-full-img" />
          </div>
        </div>
      )}

      {/* Edit Task Modal */}
      {isEditModalOpen && (
        <div
          className="photo-lightbox-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingEdit) setIsEditModalOpen(false);
          }}
        >
          <div className="edit-task-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="edit-task-modal-header">
              <div>
                <h3>Edit Task Details</h3>
                <p className="edit-modal-sub">
                  Update deadline, location, time, or expected cost for this service request.
                </p>
              </div>
              <button
                type="button"
                className="edit-modal-close"
                disabled={savingEdit}
                onClick={() => setIsEditModalOpen(false)}
                aria-label="Close modal"
              >
                <AppIcon name="close" size={16} />
              </button>
            </div>

            {editServerError && (
              <div className="edit-task-error-alert">
                <AppIcon name="warning" size={14} />
                <span>{editServerError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="edit-task-form">
              <Input
                label="Task Title *"
                type="text"
                value={editFormData.title}
                onChange={(e) => setEditFormData({ ...editFormData, title: e.target.value })}
                error={editErrors.title}
                required
              />

              <div className="edit-form-row">
                <Input
                  as="select"
                  label="Service Category *"
                  value={editFormData.category}
                  onChange={(e) => setEditFormData({ ...editFormData, category: e.target.value })}
                >
                  {['Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other'].map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </Input>

                <Input
                  label="Expected Budget (₹ INR) *"
                  type="number"
                  min="0"
                  step="50"
                  value={editFormData.budget}
                  onChange={(e) => setEditFormData({ ...editFormData, budget: e.target.value })}
                  error={editErrors.budget}
                  required
                />
              </div>

              <div className="edit-form-row">
                <Input
                  label="Preferred Deadline / Date & Time *"
                  type="datetime-local"
                  value={editFormData.deadline}
                  onChange={(e) => setEditFormData({ ...editFormData, deadline: e.target.value })}
                  error={editErrors.deadline}
                  helperText="Must be set in the future"
                  required
                />

                <Input
                  label="Service Location *"
                  type="text"
                  placeholder="e.g. 124 Park Ave, Apt 4B"
                  value={editFormData.location}
                  onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                  error={editErrors.location}
                  required
                />
              </div>

              <Input
                label="Service Time / Appointment Window (Optional)"
                type="text"
                placeholder="e.g. 10:00 AM - 12:00 PM or Morning"
                value={editFormData.serviceTime}
                onChange={(e) => setEditFormData({ ...editFormData, serviceTime: e.target.value })}
                helperText="Optional specific time window preference (defaults to deadline time)"
              />

              <Input
                as="textarea"
                rows={4}
                label="Work Description *"
                value={editFormData.description}
                onChange={(e) => setEditFormData({ ...editFormData, description: e.target.value })}
                error={editErrors.description}
                required
              />

              <div className="edit-modal-actions">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={savingEdit}
                  onClick={() => setIsEditModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="accent"
                  size="sm"
                  disabled={savingEdit}
                >
                  {savingEdit ? 'Saving Changes...' : 'Save Changes'}
                </Button>
              </div>
            </form>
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
                      color: 'var(--teal)',
                    }}
                  >
                    <AppIcon name="reopen" size={18} />
                  </div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Reopen Closed Task?</h3>
                </div>
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
                  Are you sure you want to reopen <strong>"{task.title}"</strong>?
                  <br /><br />
                  <span style={{ fontSize: '12px', color: 'var(--teal-dark)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <AppIcon name="info" size={13} />
                    <span>The task status will be set back to "Open" and it will become eligible for further provider interactions. Existing request history will be preserved.</span>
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
                      color: 'var(--coral)',
                    }}
                  >
                    <AppIcon name="warning" size={18} />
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
                      color: 'var(--teal)',
                    }}
                  >
                    <AppIcon name="handshake" size={18} />
                  </div>
                  <h3 style={{ margin: 0, fontSize: '18px' }}>Accept Provider Application?</h3>
                </div>
                <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
                  Are you sure you want to assign{' '}
                  <strong>{confirmModal.application.applicant?.name}</strong> to{' '}
                  <em>"{task.title}"</em>?
                  <br /><br />
                  <span style={{ fontSize: '12px', color: 'var(--teal-dark)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <AppIcon name="info" size={13} />
                    <span>Accepting this provider will automatically update the task to "In Progress" and decline any other pending applications.</span>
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
                      color: 'var(--coral)',
                    }}
                  >
                    <AppIcon name="warning" size={18} />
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
