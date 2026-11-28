import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import './WorkerFeed.css';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import ApplyModal from './WorkerFeedApplyModal.jsx';
import api from '../../utils/api.js';

const PREVIEW_MODE =
  import.meta.env.DEV &&
  import.meta.env.VITE_WORKER_PREVIEW === 'true';

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtBudget(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'long', year: 'numeric',
  });
}

function initials(name) {
  if (!name) return '?';
  return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function WorkerJobDetail() {
  const { taskId } = useParams();
  const navigate = useNavigate();

  const [job, setJob] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showApply, setShowApply] = useState(false);
  const [toast, setToast] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await api.get(`/worker/jobs/${taskId}`);
        if (active) setJob(data.job);
      } catch (err) {
        if (active) setError(err.message || 'Failed to load job details.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [taskId]);

  const handleApplySuccess = (applyJob, price, isPreview) => {
    setShowApply(false);
    const msg = isPreview
      ? '[Preview] Application simulated — not saved to database.'
      : `Application submitted! Offer of ${fmtBudget(price)} sent to the requester.`;
    setToast(msg);
    setTimeout(() => setToast(''), 5000);
    // Optimistically reflect applied state
    setJob((prev) => prev ? { ...prev, myApplicationStatus: 'pending' } : prev);
  };

  // ── Loading state ────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="wjd-root" aria-busy="true" aria-label="Loading job details…">
      <div className="wf-skel-card" style={{ height: 400 }} />
    </div>
  );

  // ── Error / not found state ──────────────────────────────────────────────────
  if (error || !job) return (
    <div className="wjd-root">
      <button className="wjd-back-btn" onClick={() => navigate('/worker/jobs')} aria-label="Back to Explore Jobs">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
        </svg>
        Back to Explore Jobs
      </button>
      <div className="wf-empty" role="alert">
        <div className="wf-empty-icon">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h3>Job not found</h3>
        <p>{error || 'This job may have been removed or is no longer available.'}</p>
        <button className="wf-btn-primary" onClick={() => navigate('/worker/jobs')}>
          Browse Available Jobs
        </button>
      </div>
    </div>
  );

  // ── Derived state ────────────────────────────────────────────────────────────
  const isUnavailable =
    job.status !== 'Open' ||
    !!job.assignedTo ||
    Boolean(job.isExpired);

  const applied = job.myApplicationStatus;

  // ── Render ───────────────────────────────────────────────────────────────────
  return (
    <div className="wjd-root">
      {/* Back button */}
      <button
        className="wjd-back-btn"
        onClick={() => navigate('/worker/jobs')}
        aria-label="Back to Explore Jobs"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
        </svg>
        Back to Explore Jobs
      </button>

      {/* Preview banner */}
      {PREVIEW_MODE && (
        <div className="wd-preview-banner" role="status">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <strong>Development Preview</strong> — Displaying real MongoDB data. Auth required for Apply.
        </div>
      )}

      <article className="wjd-card">
        {/* Hero image */}
        {job.imageUrl ? (
          <img className="wjd-img" src={job.imageUrl} alt={job.title} />
        ) : (
          <div className="wjd-img-placeholder" aria-hidden="true">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="7" width="20" height="14" rx="2" />
              <path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" />
            </svg>
          </div>
        )}

        <div className="wjd-body">
          {/* Badges */}
          <div className="wjd-badges">
            <span className="wf-badge wf-badge-cat">{job.category}</span>
            {job.isOverdue && job.status !== 'Completed' && (
              <span className="wf-badge" style={{ background: 'rgba(220, 38, 38, 0.12)', color: '#b91c1c', border: '1px solid rgba(220, 38, 38, 0.25)' }}>
                OVERDUE
              </span>
            )}
            {isUnavailable
              ? <span className="wf-badge" style={{ background: 'rgba(100,100,100,0.1)', color: '#555' }}>Closed</span>
              : <span className="wf-badge wf-badge-open">Open</span>
            }
            {applied && (
              <span className="wf-badge wf-badge-applied">
                Applied — {applied.charAt(0).toUpperCase() + applied.slice(1)}
              </span>
            )}
          </div>

          {/* Title */}
          <h1 className="wjd-title">{job.title}</h1>

          {/* Requester row */}
          <div className="wjd-requester-row">
            <Avatar
              initials={initials(job.postedBy?.name)}
              src={job.postedBy?.avatarUrl}
              size={34}
            />
            <span className="wjd-req-name">
              Posted by <strong>{job.postedBy?.name || 'Requester'}</strong>
            </span>
            <span className="wjd-posted-date">
              {new Date(job.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric',
              })}
            </span>
          </div>

          <hr className="wjd-divider" />

          {/* Description */}
          <div>
            <p className="wjd-desc-label">Job Description</p>
            <p className="wjd-desc">{job.description}</p>
          </div>

          <hr className="wjd-divider" />

          {/* Meta grid */}
          <div className="wjd-meta-grid">
            <div className="wjd-meta-item">
              <span className="wjd-meta-key">Budget</span>
              <span className="wjd-meta-val budget">{fmtBudget(job.budget)}</span>
            </div>
            <div className="wjd-meta-item">
              <span className="wjd-meta-key">Category</span>
              <span className="wjd-meta-val">{job.category}</span>
            </div>
            <div className="wjd-meta-item">
              <span className="wjd-meta-key">Location</span>
              <span className="wjd-meta-val">{job.location || '—'}</span>
            </div>
            <div className="wjd-meta-item">
              <span className="wjd-meta-key">Deadline</span>
              <span className="wjd-meta-val">{fmtDate(job.deadline)}</span>
            </div>
            <div className="wjd-meta-item">
              <span className="wjd-meta-key">Status</span>
              <span className="wjd-meta-val">{job.status}</span>
            </div>
            {applied && job.myProposedPrice != null && (
              <div className="wjd-meta-item">
                <span className="wjd-meta-key">Your Offer</span>
                <span className="wjd-meta-val">{fmtBudget(job.myProposedPrice)}</span>
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="wjd-actions">
            {isUnavailable ? (
              <button className="wf-btn-primary" disabled>
                Job No Longer Available
              </button>
            ) : applied ? (
              <button className="wf-btn-applied" disabled>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                Already Applied
              </button>
            ) : (
              <button
                className="wf-btn-primary"
                onClick={() => setShowApply(true)}
                id="jd-apply-btn"
              >
                Apply Now
              </button>
            )}
            <button className="wf-btn-secondary" onClick={() => navigate('/worker/jobs')}>
              ← Browse More Jobs
            </button>
          </div>
        </div>
      </article>

      {/* Apply modal */}
      {showApply && (
        <ApplyModal
          job={job}
          onClose={() => setShowApply(false)}
          onSuccess={handleApplySuccess}
        />
      )}

      {/* Success toast */}
      {toast && (
        <div className="wf-toast" role="status" aria-live="polite">
          <svg className="wf-toast-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          {toast}
        </div>
      )}
    </div>
  );
}
