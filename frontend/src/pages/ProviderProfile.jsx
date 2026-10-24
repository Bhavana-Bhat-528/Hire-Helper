import { useState, useEffect } from 'react';
import './ProviderProfile.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import Input from '../components/common/Input/Input.jsx';
import api from '../utils/api.js';

export default function ProviderProfile({
  providerId,
  onNavigate,
  showToast,
}) {
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Request modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [openTasks, setOpenTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [requestMessage, setRequestMessage] = useState('');
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [modalError, setModalError] = useState(null);

  useEffect(() => {
    async function loadProvider() {
      try {
        setLoading(true);
        setError(null);
        const data = await api.get(`/providers/${providerId}`);
        if (data && data.provider) {
          setProvider(data.provider);
        } else {
          setError('Provider not found');
        }
      } catch (err) {
        console.error('Error loading provider profile:', err);
        setError(err.message || 'Unable to load provider profile');
      } finally {
        setLoading(false);
      }
    }
    if (providerId) {
      loadProvider();
    }
  }, [providerId]);

  const handleOpenRequestModal = async () => {
    setModalError(null);
    setIsModalOpen(true);
    try {
      const data = await api.get('/tasks/my?status=Open');
      if (data && data.tasks) {
        setOpenTasks(data.tasks);
        if (data.tasks.length > 0) {
          setSelectedTaskId(data.tasks[0]._id || data.tasks[0].id);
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
        showToast(`Request sent to ${provider.name}! Waiting for provider to respond.`);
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

  const selectedTask = openTasks.find(
    (t) => (t._id || t.id) === selectedTaskId
  );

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
            <div className="profile-role-badge">
              <svg className="icn" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              Verified Service Provider
            </div>
            <div className="profile-member-date">
              Member since {new Date(provider.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
            </div>
          </div>
        </div>

        <div>
          <Button variant="primary" onClick={handleOpenRequestModal}>
            Request Service
          </Button>
        </div>
      </Card>

      {/* About & Contact Information */}
      <Card className="profile-section-card">
        <h3>Contact & Overview</h3>
        <p style={{ fontSize: '14px', lineHeight: '1.6', color: 'var(--ink)', margin: '0 0 20px' }}>
          {provider.name} is a verified service specialist on the Hire-Helper marketplace, available for direct client service requests and local task inquiries.
        </p>

        <div className="provider-info-grid">
          <div className="info-tile">
            <div className="info-tile-label">Direct Email</div>
            <div className="info-tile-value">{provider.email}</div>
          </div>

          <div className="info-tile">
            <div className="info-tile-label">Phone Contact</div>
            <div className="info-tile-value">{provider.phone || 'Provided upon request'}</div>
          </div>

          <div className="info-tile">
            <div className="info-tile-label">Platform Verification</div>
            <div className="info-tile-value" style={{ color: 'var(--teal)' }}>
              {provider.isVerified ? 'Identity Verified' : 'Standard Provider'}
            </div>
          </div>
        </div>
      </Card>

      {/* Performance & Activity Stats */}
      <Card className="profile-section-card">
        <h3>Platform Activity</h3>
        <div className="stats-counter-strip">
          <div className="stat-counter-box">
            <span className="stat-counter-val">{provider.stats?.completedTasks || 0}</span>
            <span className="stat-counter-lbl">Completed Tasks on Hire-Helper</span>
          </div>
        </div>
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
                  {openTasks.map((t) => (
                    <option key={t._id || t.id} value={t._id || t.id}>
                      {t.title} ({t.category} - ${t.budget})
                    </option>
                  ))}
                </Input>

                {selectedTask && (
                  <div className="task-summary-preview">
                    <strong>{selectedTask.title}</strong>
                    <div>🏷️ Category: {selectedTask.category}</div>
                    <div>💰 Budget: ${selectedTask.budget}</div>
                    <div>📍 Location: {selectedTask.location || 'Local / Not specified'}</div>
                    <div style={{ color: 'var(--ink-soft)', marginTop: '4px' }}>
                      {selectedTask.description.slice(0, 100)}
                      {selectedTask.description.length > 100 ? '...' : ''}
                    </div>
                  </div>
                )}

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
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
