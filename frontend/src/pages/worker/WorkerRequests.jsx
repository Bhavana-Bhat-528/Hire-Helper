import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AppIcon from '../../components/common/AppIcon.jsx';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import api from '../../utils/api.js';
import './WorkerRequests.css';

const TABS = [
  { key: 'pending', label: 'Pending', countKey: 'pending' },
  { key: 'accepted', label: 'Accepted', countKey: 'accepted' },
  { key: 'declined', label: 'Declined', countKey: 'declined' },
];
const CATEGORIES = ['Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other'];

function initials(name) {
  return name?.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').toUpperCase().slice(0, 2) || '?';
}

function formatDate(value, options = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!value || Number.isNaN(new Date(value).getTime())) return 'Not provided';
  return new Date(value).toLocaleDateString(undefined, options);
}

function formatDateTime(value) {
  if (!value || Number.isNaN(new Date(value).getTime())) return null;
  return new Date(value).toLocaleString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatBudget(value) {
  if (value === undefined || value === null || Number.isNaN(Number(value))) return 'Not provided';
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

function appointmentLabel(task) {
  const start = formatDateTime(task?.scheduledStart);
  const end = formatDateTime(task?.scheduledEnd);
  if (!start || !end) return null;
  return `${start} – ${end}`;
}

function StatusBadge({ status }) {
  const label = status === 'rejected' ? 'Declined' : status?.charAt(0).toUpperCase() + status?.slice(1);
  return <span className={`wr-status-badge wr-status-${status}`}>{label || 'Unknown'}</span>;
}

function RequestCard({ request, onDetails, onRespond, busy }) {
  const task = request.task || {};
  const requester = task.postedBy || {};
  const schedule = appointmentLabel(task);

  return (
    <article className="wr-request-card">
      <header className="wr-card-header">
        <div className="wr-requester">
          <Avatar initials={initials(requester.name)} src={requester.avatarUrl} size={46} />
          <div className="wr-requester-copy">
            <strong>{requester.name || 'Requester'}</strong>
            <span>Sent {formatDate(request.createdAt)}</span>
          </div>
        </div>
        <StatusBadge status={request.status} />
      </header>

      <div className="wr-card-content">
        <div className="wr-card-title-row">
          <div>
            <span className="wr-category">{task.category || 'Service'}</span>
            <h2>{task.title || 'Untitled request'}</h2>
          </div>
        </div>
        <p className="wr-description">{task.description || 'No task description provided.'}</p>

        <div className="wr-meta-grid">
          <div><span>Budget</span><strong>{formatBudget(task.budget)}</strong></div>
          <div><span>Proposed price</span><strong>{formatBudget(request.proposedPrice)}</strong></div>
          <div><span>Location</span><strong>{task.location || 'Not provided'}</strong></div>
          <div><span>Deadline</span><strong>{formatDate(task.deadline)}</strong></div>
          {schedule && <div className="wr-meta-wide"><span>Appointment</span><strong>{schedule}</strong></div>}
        </div>

        {request.coverMessage && (
          <blockquote className="wr-message">
            <span>Requester message</span>
            <p>{request.coverMessage}</p>
          </blockquote>
        )}
        {request.responseMessage && request.status !== 'pending' && (
          <p className="wr-response-message">{request.responseMessage}</p>
        )}
      </div>

      <footer className="wr-card-actions">
        <button type="button" className="wr-button wr-button-secondary" onClick={() => onDetails(request)}>
          View Details
        </button>
        {request.status === 'pending' && (
          <>
            <button
              type="button"
              className="wr-button wr-button-accept"
              disabled={busy}
              onClick={() => onRespond(request, 'accept')}
            >
              Accept
            </button>
            <button
              type="button"
              className="wr-button wr-button-decline"
              disabled={busy}
              onClick={() => onRespond(request, 'decline')}
            >
              Decline
            </button>
          </>
        )}
      </footer>
    </article>
  );
}

function RequestDetails({ request, onClose, onRespond, busy }) {
  const task = request.task || {};
  const requester = task.postedBy || {};
  const schedule = appointmentLabel(task);

  return (
    <div className="wr-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="wr-modal" role="dialog" aria-modal="true" aria-labelledby="wr-details-title">
        <header className="wr-modal-header">
          <div>
            <span className="wr-modal-eyebrow">Service invitation</span>
            <h2 id="wr-details-title">{task.title || 'Request details'}</h2>
          </div>
          <button type="button" className="wr-modal-close" onClick={onClose} aria-label="Close details">×</button>
        </header>

        <div className="wr-modal-content">
          <div className="wr-detail-requester">
            <Avatar initials={initials(requester.name)} src={requester.avatarUrl} size={48} />
            <div><strong>{requester.name || 'Requester'}</strong><span>Requested {formatDate(request.createdAt)}</span></div>
            <StatusBadge status={request.status} />
          </div>
          {task.imageUrl && <img className="wr-task-image" src={task.imageUrl} alt={task.title || 'Task'} />}
          <p className="wr-detail-description">{task.description || 'No task description provided.'}</p>
          <div className="wr-detail-grid">
            <div><span>Category</span><strong>{task.category || 'Not provided'}</strong></div>
            <div><span>Budget</span><strong>{formatBudget(task.budget)}</strong></div>
            <div><span>Proposed price</span><strong>{formatBudget(request.proposedPrice)}</strong></div>
            <div><span>Location</span><strong>{task.location || 'Not provided'}</strong></div>
            <div><span>Deadline</span><strong>{formatDate(task.deadline)}</strong></div>
            <div><span>Appointment</span><strong>{schedule || 'Not scheduled'}</strong></div>
          </div>
          <div className="wr-detail-message">
            <span>Requester&apos;s message</span>
            <p>{request.coverMessage || 'No additional message was provided.'}</p>
          </div>
          {request.responseMessage && (
            <div className="wr-detail-message">
              <span>Your response</span>
              <p>{request.responseMessage}</p>
            </div>
          )}
        </div>

        <footer className="wr-modal-actions">
          <button type="button" className="wr-button wr-button-secondary" onClick={onClose}>Close</button>
          {request.status === 'pending' && (
            <>
              <button type="button" className="wr-button wr-button-accept" disabled={busy} onClick={() => onRespond(request, 'accept')}>Accept</button>
              <button type="button" className="wr-button wr-button-decline" disabled={busy} onClick={() => onRespond(request, 'decline')}>Decline</button>
            </>
          )}
        </footer>
      </section>
    </div>
  );
}

function ConfirmResponse({ request, action, message, setMessage, onCancel, onConfirm, busy }) {
  const taskTitle = request.task?.title || 'this service request';
  const requesterName = request.task?.postedBy?.name || 'the requester';
  const accepting = action === 'accept';

  return (
    <div className="wr-overlay wr-confirm-overlay" role="presentation">
      <section className="wr-confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="wr-confirm-title">
        <div className={`wr-confirm-icon ${accepting ? 'is-accept' : 'is-decline'}`} aria-hidden="true">
          <AppIcon name={accepting ? 'check' : 'close'} size={18} />
        </div>
        <h2 id="wr-confirm-title">{accepting ? 'Accept this request?' : 'Decline this request?'}</h2>
        <p className="wr-confirm-task">{taskTitle}</p>
        <p>
          {accepting
            ? 'Are you sure you want to accept this job?'
            : `Are you sure you want to decline this service request from ${requesterName}?`}
        </p>
        {!accepting && (
          <label className="wr-reason-field">
            <span>Optional message</span>
            <textarea
              value={message}
              maxLength={500}
              onChange={(event) => setMessage(event.target.value)}
              placeholder="Share a short reason with the requester"
              rows={3}
            />
          </label>
        )}
        <div className="wr-confirm-actions">
          <button type="button" className="wr-button wr-button-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="button" className={`wr-button ${accepting ? 'wr-button-accept' : 'wr-button-decline'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Processing…' : accepting ? 'Confirm Acceptance' : 'Confirm Decline'}
          </button>
        </div>
      </section>
    </div>
  );
}

export default function WorkerRequests() {
  const [activeTab, setActiveTab] = useState('pending');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [requests, setRequests] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, accepted: 0, declined: 0 });
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [declineMessage, setDeclineMessage] = useState('');
  const [processingId, setProcessingId] = useState('');
  const [toast, setToast] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setSearchTerm(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useMemo(() => {
    const params = new URLSearchParams({ status: activeTab, page: String(page), limit: '9', sort });
    if (searchTerm) params.set('search', searchTerm);
    if (category) params.set('category', category);
    return params.toString();
  }, [activeTab, category, page, searchTerm, sort]);

  const requestSeqRef = useRef(0);

  const loadRequests = useCallback(async () => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError('');
    try {
      const data = await api.get(`/worker/requests?${query}`);
      if (seq !== requestSeqRef.current) return;
      setRequests(data.requests || []);
      setCounts(data.counts || { pending: 0, accepted: 0, declined: 0 });
      setPages(Math.max(1, data.pages || 1));
    } catch (requestError) {
      if (seq !== requestSeqRef.current) return;
      setError(requestError.message || 'Unable to load incoming requests.');
    } finally {
      if (seq === requestSeqRef.current) {
        setLoading(false);
      }
    }
  }, [query]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  useEffect(() => {
    const onSync = () => loadRequests();
    window.addEventListener('hire-helper:sync', onSync);
    return () => window.removeEventListener('hire-helper:sync', onSync);
  }, [loadRequests]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, category, searchTerm, sort]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const beginResponse = (request, action) => {
    setSelectedRequest(request);
    setDeclineMessage('');
    setConfirmation({ request, action });
  };

  const confirmResponse = async () => {
    if (!confirmation) return;
    const { request, action } = confirmation;
    const requestId = request._id || request.id;
    setProcessingId(requestId);
    try {
      const result = await api.patch(`/worker/requests/${requestId}/respond`, {
        action,
        ...(action === 'decline' ? { message: declineMessage.trim() } : {}),
      });
      setConfirmation(null);
      setSelectedRequest(null);
      setToast(result.message || (action === 'accept' ? 'Request accepted successfully.' : 'Request declined successfully.'));
      await loadRequests();
    } catch (requestError) {
      setToast('');
      setConfirmation(null);
      await loadRequests();
      setError(requestError.message || 'Unable to process this request.');
    } finally {
      setProcessingId('');
    }
  };

  const pendingCount = counts.pending || 0;

  return (
    <main className="wr-page">
      <header className="wr-page-header">
        <div>
          <p className="wr-eyebrow">Worker portal</p>
          <h1>Incoming Requests</h1>
          <p className="wr-subtitle">Review and manage service requests sent directly to you.</p>
        </div>
        <div className="wr-pending-summary" aria-live="polite">
          <span className="wr-pending-number">{pendingCount}</span>
          <span>{pendingCount === 1 ? 'Request' : 'Requests'} Awaiting Response</span>
        </div>
      </header>

      <section className="wr-toolbar" aria-label="Request search and filters">
        <label className="wr-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
          </svg>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search requests by job title, customer, or category..."
            aria-label="Search incoming requests"
          />
        </label>
        <label className="wr-select-label">
          <span>Category</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="wr-select-label">
          <span>Sort by</span>
          <select value={sort} onChange={(event) => setSort(event.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="deadline">Deadline soonest</option>
          </select>
        </label>
      </section>

      <nav className="wr-tabs" aria-label="Request status">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            className={`wr-tab${activeTab === tab.key ? ' active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
            aria-current={activeTab === tab.key ? 'page' : undefined}
          >
            {tab.label}<span>{counts[tab.countKey] || 0}</span>
          </button>
        ))}
      </nav>

      {loading ? (
        <div className="wr-loading" role="status" aria-live="polite">
          <span className="wr-spinner" aria-hidden="true" />
          Loading your incoming requests…
        </div>
      ) : error && requests.length === 0 ? (
        <section className="wr-empty wr-error-state" role="alert">
          <h2>Unable to load requests</h2>
          <p>{error}</p>
          <button type="button" className="wr-button wr-button-secondary" onClick={loadRequests}>Retry</button>
        </section>
      ) : requests.length === 0 ? (
        <section className="wr-empty" role="status">
          <div className="wr-empty-icon" aria-hidden="true">⌑</div>
          <h2>
            {searchTerm || category
              ? 'No matching requests'
              : activeTab === 'pending'
                ? 'No active requests available right now.'
                : `No ${activeTab} requests yet`}
          </h2>
          <p>
            {searchTerm || category
              ? 'Try another search or clear a filter to see more invitations.'
              : activeTab === 'pending'
                ? 'New service invitations from requesters will appear here.'
                : `Your ${activeTab} invitation history will appear here.`}
          </p>
          {(search || category) && (
            <button type="button" className="wr-button wr-button-secondary" onClick={() => { setSearch(''); setCategory(''); }}>
              Clear filters
            </button>
          )}
        </section>
      ) : (
        <section className="wr-request-grid" aria-label={`${activeTab} incoming requests`}>
          {requests.map((request) => (
            <RequestCard
              key={request._id || request.id}
              request={request}
              onDetails={setSelectedRequest}
              onRespond={beginResponse}
              busy={processingId === (request._id || request.id)}
            />
          ))}
        </section>
      )}

      {!loading && pages > 1 && (
        <nav className="wr-pagination" aria-label="Request pages">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
          <span>Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((value) => Math.min(pages, value + 1))}>Next</button>
        </nav>
      )}

      {selectedRequest && !confirmation && (
        <RequestDetails
          request={selectedRequest}
          onClose={() => setSelectedRequest(null)}
          onRespond={beginResponse}
          busy={processingId === (selectedRequest._id || selectedRequest.id)}
        />
      )}

      {confirmation && (
        <ConfirmResponse
          request={confirmation.request}
          action={confirmation.action}
          message={declineMessage}
          setMessage={setDeclineMessage}
          onCancel={() => setConfirmation(null)}
          onConfirm={confirmResponse}
          busy={processingId === (confirmation.request._id || confirmation.request.id)}
        />
      )}

      {toast && <div className="wr-toast" role="status" aria-live="polite">{toast}</div>}
    </main>
  );
}
