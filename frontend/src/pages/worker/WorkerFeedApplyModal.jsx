/**
 * WorkerFeedApplyModal.jsx
 *
 * Shared Apply For Job modal used by both WorkerFeed and WorkerJobDetail.
 * In PREVIEW_MODE, simulates submission without calling the backend.
 */
import { useState, useEffect, useRef } from 'react';
import AppIcon from '../../components/common/AppIcon.jsx';
import api from '../../utils/api.js';

const PREVIEW_MODE =
  import.meta.env.DEV &&
  import.meta.env.VITE_WORKER_PREVIEW === 'true';

function fmtBudget(n) {
  return `₹${Number(n).toLocaleString('en-IN')}`;
}

export default function ApplyModal({ job, onClose, onSuccess }) {
  const [price, setPrice]       = useState(String(job.budget ?? ''));
  const [message, setMessage]   = useState('');
  const [submitting, setSubmit] = useState(false);
  const [error, setError]       = useState('');
  const firstRef = useRef(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const charsLeft = 500 - message.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const priceNum = Number(price);
    if (!price || isNaN(priceNum) || priceNum < 0) {
      setError('Please enter a valid proposed price.');
      return;
    }
    if (message.length > 500) {
      setError('Cover message must not exceed 500 characters.');
      return;
    }

    if (PREVIEW_MODE) {
      setSubmit(true);
      await new Promise((r) => setTimeout(r, 800));
      setSubmit(false);
      onSuccess(job, priceNum, true);
      return;
    }

    setSubmit(true);
    try {
      const taskId = job._id || job.id;
      await api.post(`/worker/jobs/${taskId}/apply`, {
        proposedPrice: priceNum,
        coverMessage: message.trim(),
      });
      onSuccess(job, priceNum, false);
    } catch (err) {
      setError(err.message || 'Failed to submit application. Please try again.');
    } finally {
      setSubmit(false);
    }
  };

  return (
    <div className="wf-modal-backdrop" role="dialog" aria-modal="true" aria-label="Apply for job">
      <div className="wf-modal">
        <div className="wf-modal-header">
          <h3>Apply for Job</h3>
          <button className="wf-modal-close" onClick={onClose} aria-label="Close modal">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="wf-modal-body">
            {/* Job summary */}
            <div className="wf-modal-job-summary" aria-label="Job being applied to">
              <p className="wf-modal-job-title">{job.title}</p>
              <div className="wf-modal-job-meta">
                <span>{job.category}</span>
                <span>Budget: {fmtBudget(job.budget)}</span>
                {job.location && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <AppIcon name="location" size={12} />
                    <span>{job.location}</span>
                  </span>
                )}
              </div>
            </div>

            {/* Preview warning */}
            {PREVIEW_MODE && (
              <div className="wd-preview-banner" role="status">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                <span><strong>Preview mode:</strong> This application will NOT be saved to MongoDB.</span>
              </div>
            )}

            {/* Proposed price */}
            <div className="wf-form-group">
              <label className="wf-form-label" htmlFor="modal-apply-price">
                Proposed Price (₹) <span aria-hidden="true">*</span>
              </label>
              <input
                id="modal-apply-price"
                ref={firstRef}
                type="number"
                min="0"
                className="wf-form-input"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={`e.g. ${job.budget}`}
                required
                aria-required="true"
              />
            </div>

            {/* Cover message */}
            <div className="wf-form-group">
              <label className="wf-form-label" htmlFor="modal-apply-message">Cover Message</label>
              <textarea
                id="modal-apply-message"
                className="wf-form-textarea"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={500}
                placeholder="Hello! I have experience in this type of work and would be happy to help. I am available to discuss the requirements."
                aria-describedby="modal-apply-chars"
              />
              <span
                id="modal-apply-chars"
                className={`wf-char-count${charsLeft < 0 ? ' over' : ''}`}
              >
                {charsLeft} characters remaining
              </span>
            </div>

            {error && (
              <p className="wf-form-error" role="alert">{error}</p>
            )}
          </div>

          <div className="wf-modal-footer">
            <button
              type="button"
              className="wf-btn-secondary"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="wf-btn-primary"
              disabled={submitting}
              id="modal-apply-submit-btn"
            >
              {submitting ? (
                <>
                  <svg
                    width="14" height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    style={{ animation: 'spin 0.8s linear infinite' }}
                  >
                    <polyline points="23 4 23 10 17 10" />
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
                  </svg>
                  Submitting…
                </>
              ) : 'Submit Application'}
            </button>
          </div>
        </form>
      </div>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
