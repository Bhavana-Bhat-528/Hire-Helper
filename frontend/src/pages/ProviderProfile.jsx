import { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import './ProviderProfile.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import Input from '../components/common/Input/Input.jsx';
import RatingStars from '../components/reviews/RatingStars.jsx';
import RatingReviewsSection from '../components/reviews/RatingReviewsSection.jsx';
import api from '../utils/api.js';
import { formatINR } from '../utils/currency.js';

export default function ProviderProfile({
  providerId,
  onNavigate,
  showToast,
}) {
  const [searchParams] = useSearchParams();
  const queryTaskId = searchParams.get('taskId') || '';

  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Reviews state
  const [reviewSummary, setReviewSummary] = useState({
    averageRating: null,
    reviewCount: 0,
    distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [reviews, setReviews] = useState([]);
  const [reviewPage, setReviewPage] = useState(1);
  const [hasMoreReviews, setHasMoreReviews] = useState(false);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsLoadingMore, setReviewsLoadingMore] = useState(false);
  const [reviewsError, setReviewsError] = useState('');

  // Request modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [openTasks, setOpenTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [modalError, setModalError] = useState(null);

  const loadReviews = useCallback(async (targetPage = 1, append = false) => {
    if (!providerId) return;
    try {
      if (append) {
        setReviewsLoadingMore(true);
      } else {
        setReviewsLoading(true);
      }
      setReviewsError('');
      const data = await api.get(`/providers/${providerId}/reviews?page=${targetPage}&limit=5`);
      if (data?.summary) {
        setReviewSummary(data.summary);
      }
      const incoming = Array.isArray(data?.reviews) ? data.reviews : [];
      setReviews((prev) => {
        if (!append) return incoming;
        const seen = new Set(prev.map((item) => item.id));
        return [...prev, ...incoming.filter((item) => !seen.has(item.id))];
      });
      setReviewPage(targetPage);
      setHasMoreReviews(Boolean(data?.pagination?.hasMore));
    } catch (err) {
      setReviewsError(err.message || 'Unable to load customer reviews.');
    } finally {
      setReviewsLoading(false);
      setReviewsLoadingMore(false);
    }
  }, [providerId]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        setError(null);
        const [provRes, tasksRes] = await Promise.allSettled([
          api.get(`/providers/${providerId}`),
          api.get('/tasks/my?status=Open'),
        ]);

        if (provRes.status === 'fulfilled' && provRes.value && provRes.value.provider) {
          setProvider(provRes.value.provider);
          if (provRes.value.provider.stats) {
            setReviewSummary((prev) => ({
              averageRating: provRes.value.provider.stats.averageRating ?? prev.averageRating,
              reviewCount: provRes.value.provider.stats.reviewCount ?? prev.reviewCount,
              distribution: provRes.value.provider.stats.distribution || prev.distribution,
            }));
          }
        } else {
          setError(provRes.status === 'rejected' ? provRes.reason?.message : 'Provider not found');
        }

        if (tasksRes.status === 'fulfilled' && tasksRes.value && tasksRes.value.tasks) {
          const loaded = tasksRes.value.tasks;
          setOpenTasks(loaded);
          if (loaded.length > 0) {
            const matched = queryTaskId && loaded.find((t) => (t._id || t.id)?.toString() === queryTaskId);
            setSelectedTaskId(matched ? (matched._id || matched.id) : (loaded[0]._id || loaded[0].id));
          }
        }
      } catch (err) {
        console.error('Error loading provider profile:', err);
        setError(err.message || 'Unable to load provider profile');
      } finally {
        setLoading(false);
      }
    }
    if (providerId) {
      loadData();
      loadReviews(1, false);
    }
  }, [providerId, queryTaskId, loadReviews]);

  useEffect(() => {
    if (loading || !provider) return;
    if (sessionStorage.getItem('hh_scroll_to_reviews') === String(providerId)) {
      sessionStorage.removeItem('hh_scroll_to_reviews');
      requestAnimationFrame(() => {
        document.getElementById('customer-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [loading, provider, providerId]);

  useEffect(() => {
    const onSync = () => {
      if (providerId) loadReviews(1, false);
    };
    window.addEventListener('hire-helper:sync', onSync);
    return () => window.removeEventListener('hire-helper:sync', onSync);
  }, [providerId, loadReviews]);

  const handleOpenRequestModal = async () => {
    setModalError(null);
    setIsModalOpen(true);
    try {
      const data = await api.get('/tasks/my?status=Open');
      if (data && data.tasks) {
        setOpenTasks(data.tasks);
        if (data.tasks.length > 0) {
          const matched = queryTaskId && data.tasks.find((t) => (t._id || t.id)?.toString() === queryTaskId);
          if (matched) {
            setSelectedTaskId(matched._id || matched.id);
          } else if (!selectedTaskId) {
            setSelectedTaskId(data.tasks[0]._id || data.tasks[0].id);
          }
        }
      }
    } catch (e) {
      console.error('Error fetching open tasks:', e);
      setModalError('Could not load your open requests');
    }
  };

  const handleSendRequest = async (e) => {
    e.preventDefault();
    if (!selectedTaskId || !provider) return;

    if (
      selectedTaskInteraction?.status === 'rejected' &&
      selectedTaskInteraction?.requestType === 'direct_invitation'
    ) {
      setModalError(
        `${provider.name} has previously declined this task request. You cannot send another request to this provider for the same task.`
      );
      return;
    }

    try {
      setSubmittingRequest(true);
      setModalError(null);

      const targetProvId = provider._id || provider.id;
      const res = await api.post(`/tasks/${selectedTaskId}/request-provider`, {
        providerId: targetProvId,
        message: requestMessage.trim() || undefined,
      });

      if (res && res.success) {
        setIsModalOpen(false);
        showToast(`Request sent successfully to ${provider.name}!`);
        onNavigate('my-requests');
      }
    } catch (err) {
      console.error('Error sending request to provider:', err);
      setModalError(err.message || 'Failed to send request to provider');
    } finally {
      setSubmittingRequest(false);
    }
  };

  const initials = provider?.name
    ? provider.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'SP';

  const workerProfile = provider?.workerProfile || {};
  const selectedTask = openTasks.find(
    (t) => (t._id || t.id) === selectedTaskId
  );

  const targetProvId = (provider?._id || provider?.id)?.toString();
  const selectedTaskInteraction = selectedTask?.applicants?.find((app) => {
    const applicantId = (app.applicant?._id || app.applicant?.id || app.applicant)?.toString();
    return applicantId === targetProvId;
  });

  const singleTask = openTasks.length === 1 ? openTasks[0] : null;
  const singleTaskInteraction = singleTask?.applicants?.find((app) => {
    const applicantId = (app.applicant?._id || app.applicant?.id || app.applicant)?.toString();
    return applicantId === targetProvId;
  });
  const hasSingleTaskIncomingApplication = singleTaskInteraction?.requestType === 'worker_application';
  const isSingleTaskDeclined =
    singleTaskInteraction?.status === 'rejected' &&
    singleTaskInteraction?.requestType === 'direct_invitation';
  const isSingleTaskPending =
    singleTaskInteraction?.status === 'pending' &&
    singleTaskInteraction?.requestType === 'direct_invitation';
  const isSingleTaskAccepted =
    singleTaskInteraction?.status === 'accepted';

  if (loading) {
    return (
      <Card style={{ padding: '48px', textAlign: 'center', color: 'var(--ink-soft)' }}>
        <p>Loading service provider profile...</p>
      </Card>
    );
  }

  if (error || !provider) {
    return (
      <Card style={{ padding: '48px', textAlign: 'center' }}>
        <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error || 'Provider not found.'}</p>
        <Button variant="outline" size="sm" onClick={() => onNavigate('providers')}>
          Back to Service Providers
        </Button>
      </Card>
    );
  }

  return (
    <div className="provider-profile-container">
      {/* Back button */}
      <button className="back-nav-btn" onClick={() => onNavigate('providers')}>
        &larr; Back to Service Providers
      </button>

      {/* Hero Header Card */}
      <Card className="provider-profile-hero">
        <div className="profile-main-info">
          <Avatar initials={initials} src={provider.avatarUrl} size={84} />
          <div className="profile-heading-area">
            <h2>{provider.name}</h2>
            <p className="provider-professional-title">{workerProfile.professionalTitle || 'Skilled Service Provider'}</p>
            <div className="provider-hero-rating">
              {reviewSummary.reviewCount > 0 && reviewSummary.averageRating !== null ? (
                <>
                  <span className="provider-hero-rating-val">
                    {Number(reviewSummary.averageRating).toFixed(1)} / 5
                  </span>
                  <RatingStars rating={reviewSummary.averageRating} size={16} />
                  <span className="provider-hero-rating-count">
                    Based on {reviewSummary.reviewCount} customer {reviewSummary.reviewCount === 1 ? 'review' : 'reviews'}.
                  </span>
                </>
              ) : (
                <span className="provider-hero-no-reviews">New Professional – No reviews yet</span>
              )}
            </div>
            <div className="profile-role-badge">
              {provider.isVerified && (
                <svg className="icn" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              )}
              {provider.isVerified ? 'Identity Verified' : 'Service Provider'}
            </div>
            <span className={`provider-public-availability${workerProfile.isAvailable === false ? ' is-unavailable' : ''}`}>
              {workerProfile.isAvailable === false ? 'Unavailable for new work' : 'Available for work'}
            </span>
            <div className="profile-public-location">
              {[workerProfile.city, workerProfile.state].filter(Boolean).join(', ') || 'Location not provided'}
            </div>
            <div className="profile-member-date">
              Member since {new Date(provider.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </div>
          </div>
        </div>

        <div>
          {hasSingleTaskIncomingApplication ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
              <span
                style={{
                  background: singleTaskInteraction.status === 'pending' ? 'var(--marigold-soft)' : '#e2f2e8',
                  color: singleTaskInteraction.status === 'pending' ? '#8A5A0A' : '#135c37',
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '12px',
                  fontWeight: 650,
                  border: '1px solid currentColor',
                }}
              >
                {singleTaskInteraction.status === 'pending'
                  ? 'Application Pending'
                  : singleTaskInteraction.status === 'accepted'
                  ? 'Application Accepted'
                  : 'Application Declined'}
              </span>
              <Button variant="outline" size="sm" onClick={() => onNavigate('my-requests')}>
                Review in My Requests
              </Button>
            </div>
          ) : isSingleTaskDeclined ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
              <span
                style={{
                  background: '#ffebee',
                  color: '#c62828',
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '12px',
                  fontWeight: 700,
                  border: '1px solid #ef9a9a',
                }}
              >
                Request Declined
              </span>
              <span style={{ fontSize: '12px', color: 'var(--ink-soft)' }}>
                {provider.name} previously declined your request
              </span>
            </div>
          ) : isSingleTaskPending ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
              <span
                style={{
                  background: 'var(--marigold-soft)',
                  color: '#8A5A0A',
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '12px',
                  fontWeight: 650,
                  border: '1px solid currentColor',
                }}
              >
                Request Pending
              </span>
              <Button variant="outline" size="sm" onClick={() => onNavigate('my-requests')}>
                Track in My Requests
              </Button>
            </div>
          ) : isSingleTaskAccepted ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
              <span
                style={{
                  background: '#e2f2e8',
                  color: '#135c37',
                  padding: '5px 12px',
                  borderRadius: '16px',
                  fontSize: '12px',
                  fontWeight: 650,
                  border: '1px solid currentColor',
                }}
              >
                Assigned to Task
              </span>
              <Button variant="outline" size="sm" onClick={() => onNavigate('my-requests')}>
                View in My Requests
              </Button>
            </div>
          ) : (
            <Button variant="primary" onClick={handleOpenRequestModal}>
              Request Service
            </Button>
          )}
        </div>
      </Card>

      {/* Professional profile information */}
      <Card className="profile-section-card">
        <h3>About & Professional Details</h3>
        <p style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--ink)', margin: '0 0 20px' }}>
          {workerProfile.bio || `${provider.name} is a service provider on the Hire-Helper marketplace.`}
        </p>

        <div className="provider-info-grid">
          <div className="info-tile">
            <div className="info-tile-label">Experience</div>
            <div className="info-tile-value">{workerProfile.experienceYears || 0} years</div>
          </div>
          <div className="info-tile">
            <div className="info-tile-label">Service location</div>
            <div className="info-tile-value">{[workerProfile.city, workerProfile.state].filter(Boolean).join(', ') || 'Not provided'}</div>
          </div>
          <div className="info-tile">
            <div className="info-tile-label">Starting rate</div>
            <div className="info-tile-value">
              {workerProfile.startingRate === null || workerProfile.startingRate === undefined
                ? 'Not provided'
                : `₹${Number(workerProfile.startingRate).toLocaleString('en-IN')}${workerProfile.rateType === 'hourly' ? ' / hour' : workerProfile.rateType === 'per_service' ? ' / service' : ''}`}
            </div>
          </div>
          {workerProfile.languages?.length > 0 && (
            <div className="info-tile">
              <div className="info-tile-label">Languages</div>
              <div className="info-tile-value">{workerProfile.languages.join(', ')}</div>
            </div>
          )}
        </div>
        {workerProfile.skills?.length > 0 && (
          <div className="public-provider-group">
            <h4>Skills</h4>
            <div className="public-provider-chips">{workerProfile.skills.map((skill) => <span key={skill}>{skill}</span>)}</div>
          </div>
        )}
        {workerProfile.serviceAreas?.length > 0 && (
          <div className="public-provider-group">
            <h4>Service areas</h4>
            <div className="public-provider-chips">{workerProfile.serviceAreas.map((area) => <span key={area}>{area}</span>)}</div>
          </div>
        )}
      </Card>

      {/* Performance & Activity Stats */}
      <Card className="profile-section-card">
        <h3>Platform Activity</h3>
        <div className="stats-counter-strip">
          <div className="stat-counter-box">
            <span className="stat-counter-val">{provider.stats?.completedTasks || 0}</span>
            <span className="stat-counter-lbl">Completed Tasks on Hire-Helper</span>
          </div>
          <div className="stat-counter-box">
            <span className="stat-counter-val">{provider.stats?.activeTasks || 0}</span>
            <span className="stat-counter-lbl">Active Jobs</span>
          </div>
        </div>
      </Card>

      {workerProfile.portfolio?.length > 0 && (
        <Card className="profile-section-card">
          <h3>Work Portfolio</h3>
          <div className="public-provider-portfolio">
            {workerProfile.portfolio.map((image) => (
              <img key={image._id || image.url} src={image.url} alt={`${provider.name}'s previous work`} loading="lazy" />
            ))}
          </div>
        </Card>
      )}

      {/* Customer Reviews & Ratings */}
      <Card className="profile-section-card">
        <RatingReviewsSection
          id="customer-reviews"
          title="Customer Reviews & Ratings"
          summary={reviewSummary}
          reviews={reviews}
          loading={reviewsLoading}
          loadingMore={reviewsLoadingMore}
          error={reviewsError}
          onRetry={() => loadReviews(1, false)}
          hasMore={hasMoreReviews}
          onLoadMore={() => loadReviews(reviewPage + 1, true)}
          onCollapse={() => loadReviews(1, false)}
        />
      </Card>

      {/* Request Service Modal */}
      {isModalOpen && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <h3>Request {provider.name} for a Task</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: '13px', margin: '0 0 16px' }}>
              Select one of your existing tasks. Your request will be sent to {provider.name}, who will review it and decide whether to accept or decline.
            </p>

            {modalError && (
              <div style={{ background: 'var(--coral-soft)', color: '#A8351E', padding: '10px 14px', borderRadius: '8px', marginBottom: '14px', fontSize: '13px' }}>
                {modalError}
              </div>
            )}

            {openTasks.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '24px 0' }}>
                <p style={{ color: 'var(--ink-soft)', fontSize: '14px', marginBottom: '16px' }}>
                  You do not have any open service requests right now. Create a request first, then ask {provider.name} to work on it!
                </p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setIsModalOpen(false);
                    onNavigate('submit-request');
                  }}
                >
                  Create a Service Request
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSendRequest}>
                <Input
                  as="select"
                  label="Select Your Task *"
                  value={selectedTaskId}
                  onChange={(e) => setSelectedTaskId(e.target.value)}
                  required
                >
                  {openTasks.map((t) => {
                    const tInter = t.applicants?.find((app) => {
                      const applicantId = (app.applicant?._id || app.applicant?.id || app.applicant)?.toString();
                      return applicantId === targetProvId;
                    });
                    let suffix = '';
                    if (tInter) {
                      if (tInter.requestType === 'worker_application') {
                        suffix = tInter.status === 'pending' ? ' — [Application Pending]' : ` — [Application: ${tInter.status}]`;
                      } else {
                        suffix =
                          tInter.status === 'pending'
                            ? ' — [Request Sent: Pending]'
                            : tInter.status === 'rejected'
                            ? ' — [Request Declined]'
                            : ` — [Request: ${tInter.status}]`;
                      }
                    }
                    return (
                      <option key={t._id || t.id} value={t._id || t.id}>
                        {t.title} ({t.category} - {formatINR(t.budget)}){suffix}
                      </option>
                    );
                  })}
                </Input>

                {selectedTask && (
                  <div className="task-summary-preview">
                    <strong>{selectedTask.title}</strong>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AppIcon name="tag" size={13} />
                      <span>Category: {selectedTask.category}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AppIcon name="rupee" size={13} />
                      <span>Budget: {formatINR(selectedTask.budget)}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <AppIcon name="location" size={13} />
                      <span>Location: {selectedTask.location || 'Local / Not specified'}</span>
                    </div>
                    <div style={{ color: 'var(--ink-soft)', marginTop: '4px' }}>
                      {selectedTask.description.slice(0, 100)}
                      {selectedTask.description.length > 100 ? '...' : ''}
                    </div>

                    {/* Selected Task Interaction Status Indication */}
                    {selectedTaskInteraction && (
                      <div
                        style={{
                          marginTop: '12px',
                          padding: '12px 14px',
                          borderRadius: '8px',
                          border: '1px solid',
                          borderColor:
                            selectedTaskInteraction.status === 'pending'
                              ? '#e0aa3e'
                              : selectedTaskInteraction.status === 'accepted'
                              ? '#2e7d32'
                              : '#c62828',
                          background:
                            selectedTaskInteraction.status === 'pending'
                              ? 'var(--marigold-soft)'
                              : selectedTaskInteraction.status === 'accepted'
                              ? '#e8f5e9'
                              : 'var(--coral-soft)',
                          color: 'var(--ink)',
                          fontSize: '13px',
                          lineHeight: '1.5',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <strong
                            style={{
                              textTransform: 'uppercase',
                              fontSize: '11px',
                              letterSpacing: '0.04em',
                              padding: '2px 8px',
                              borderRadius: '12px',
                              background: '#fff',
                              fontWeight: 700,
                              color:
                                selectedTaskInteraction.status === 'pending'
                                  ? '#8A5A0A'
                                  : selectedTaskInteraction.status === 'accepted'
                                  ? '#135c37'
                                  : '#c62828',
                            }}
                          >
                            {selectedTaskInteraction.requestType === 'worker_application'
                              ? selectedTaskInteraction.status === 'pending'
                                ? 'Application Pending'
                                : selectedTaskInteraction.status === 'accepted'
                                ? 'Application Accepted'
                                : 'Application Declined'
                              : selectedTaskInteraction.status === 'pending'
                              ? 'Request Pending'
                              : selectedTaskInteraction.status === 'accepted'
                              ? 'Request Accepted'
                              : 'Request Declined'}
                          </strong>
                        </div>
                        {selectedTaskInteraction.requestType === 'worker_application' ? (
                          <div>
                            {selectedTaskInteraction.status === 'pending' && (
                              <>
                                <strong>{provider.name}</strong> has already applied for this task. You can review and accept or decline their application directly in My Requests.
                              </>
                            )}
                            {selectedTaskInteraction.status === 'accepted' && (
                              <>
                                <strong>{provider.name}</strong> has already been accepted and assigned to this task.
                              </>
                            )}
                            {selectedTaskInteraction.status === 'rejected' && (
                              <>
                                You previously declined <strong>{provider.name}</strong>'s application for this task.
                              </>
                            )}
                          </div>
                        ) : (
                          <div>
                            {selectedTaskInteraction.status === 'pending' && (
                              <>
                                You have already sent a service request to <strong>{provider.name}</strong> for this task. Waiting for their response.
                              </>
                            )}
                            {selectedTaskInteraction.status === 'accepted' && (
                              <>
                                <strong>{provider.name}</strong> accepted your request for this task.
                              </>
                            )}
                            {selectedTaskInteraction.status === 'rejected' && (
                              <div style={{ color: '#c62828', fontWeight: 500 }}>
                                <strong>{provider.name}</strong> previously declined your request for this task. You cannot send another request to this provider for the same task. You may choose another task above or request another service provider.
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Modal action buttons based on task interaction status */}
                {selectedTaskInteraction?.requestType === 'worker_application' ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="button"
                      variant="accent"
                      size="sm"
                      onClick={() => {
                        setIsModalOpen(false);
                        onNavigate('my-requests');
                      }}
                    >
                      Review in My Requests &rarr;
                    </Button>
                  </div>
                ) : selectedTaskInteraction?.requestType === 'direct_invitation' && selectedTaskInteraction.status === 'pending' ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setIsModalOpen(false);
                        onNavigate('my-requests');
                      }}
                    >
                      Track in My Requests &rarr;
                    </Button>
                  </div>
                ) : selectedTaskInteraction?.requestType === 'direct_invitation' && selectedTaskInteraction.status === 'rejected' ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        setIsModalOpen(false);
                        onNavigate('providers');
                      }}
                    >
                      Browse Other Providers &rarr;
                    </Button>
                  </div>
                ) : selectedTaskInteraction?.status === 'accepted' ? (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setIsModalOpen(false)}
                    >
                      Close
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setIsModalOpen(false);
                        onNavigate('my-requests');
                      }}
                    >
                      View in My Requests &rarr;
                    </Button>
                  </div>
                ) : (
                  <>
                    <Input
                      as="textarea"
                      rows={3}
                      label="Message to Provider (Optional)"
                      placeholder={`Hi ${provider.name}, I would love for you to help with this task. Please let me know your availability!`}
                      value={requestMessage}
                      onChange={(e) => setRequestMessage(e.target.value)}
                    />

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '20px' }}>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={submittingRequest}
                        onClick={() => setIsModalOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        disabled={submittingRequest || !selectedTaskId}
                      >
                        {submittingRequest ? 'Sending Request...' : 'Send Request to Provider'}
                      </Button>
                    </div>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
