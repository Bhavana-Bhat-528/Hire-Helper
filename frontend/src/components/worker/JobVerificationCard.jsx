import { useState, useEffect, useRef } from 'react';
import AppIcon from '../common/AppIcon.jsx';
import api from '../../utils/api.js';
import './JobVerificationCard.css';

function formatCountdown(ms) {
  if (ms <= 0) return '0:00';
  const totalSec = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function getStageMeta(job) {
  const stage = job.verification?.stage || 'NOT_STARTED';
  if (job.status === 'Completed' || stage === 'COMPLETED') {
    return { key: 'COMPLETED', label: 'Completed', tone: 'completed' };
  }
  if (job.status === 'Awaiting Review' || stage === 'AWAITING_REVIEW') {
    return { key: 'AWAITING_REVIEW', label: 'Awaiting Customer Review', tone: 'review' };
  }
  if (stage === 'COMPLETION_OTP_PENDING') {
    return { key: 'COMPLETION_OTP_PENDING', label: 'Waiting for Completion Verification', tone: 'pending' };
  }
  if (stage === 'IN_PROGRESS' || (job.status === 'In Progress' && stage === 'NOT_STARTED')) {
    return { key: 'IN_PROGRESS', label: 'In Progress', tone: 'progress' };
  }
  if (stage === 'START_OTP_PENDING') {
    return { key: 'START_OTP_PENDING', label: 'Waiting for Start Verification', tone: 'pending' };
  }
  return { key: 'NOT_STARTED', label: 'Waiting for Start Verification', tone: 'assigned' };
}

export default function JobVerificationCard({ job, onUpdated }) {
  const taskId = job._id || job.id;
  const stageMeta = getStageMeta(job);
  const stage = stageMeta.key;

  const [digits, setDigits] = useState(['', '', '', '', '', '']);
  const [requesting, setRequesting] = useState(false);
  const [retryingEmail, setRetryingEmail] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [notice, setNotice] = useState('');
  const [nowMs, setNowMs] = useState(Date.now());
  const inputRefs = useRef([]);

  const isStartPending = stage === 'START_OTP_PENDING';
  const isCompletionPending = stage === 'COMPLETION_OTP_PENDING';
  const isOtpEntry = isStartPending || isCompletionPending;

  const issuedAt = isStartPending
    ? job.verification?.startOtpIssuedAt
    : isCompletionPending
      ? job.verification?.completionOtpIssuedAt
      : null;

  const expiresAt = isStartPending
    ? job.verification?.startOtpExpiresAt
    : isCompletionPending
      ? job.verification?.completionOtpExpiresAt
      : null;

  useEffect(() => {
    if (!isOtpEntry) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [isOtpEntry]);

  useEffect(() => {
    setDigits(['', '', '', '', '', '']);
    setError('');
  }, [stage]);

  const cooldownLeftSec = issuedAt
    ? Math.max(0, Math.ceil((new Date(issuedAt).getTime() + 60000 - nowMs) / 1000))
    : 0;
  const expiryLeftMs = expiresAt ? Math.max(0, new Date(expiresAt).getTime() - nowMs) : 0;
  const isOtpExpired = Boolean(expiresAt && expiryLeftMs <= 0);

  const handleDigitChange = (index, rawVal) => {
    const cleaned = rawVal.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }
    if (cleaned.length > 1) {
      const chars = cleaned.slice(0, 6).split('');
      setDigits((prev) => {
        const next = [...prev];
        for (let i = 0; i < 6; i++) next[i] = chars[i] || '';
        return next;
      });
      const focusIdx = Math.min(chars.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event) => {
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    event.preventDefault();
    const next = ['', '', '', '', '', ''];
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    setDigits(next);
    inputRefs.current[Math.min(pasted.length, 5)]?.focus();
  };

  const handleRequestOtp = async (kind) => {
    setError('');
    setWarning('');
    setNotice('');
    setRequesting(true);
    try {
      const endpoint =
        kind === 'start'
          ? `/worker/jobs/${taskId}/start-otp/request`
          : `/worker/jobs/${taskId}/completion-otp/request`;
      const res = await api.post(endpoint, {});
      if (res.emailSent === false) {
        setWarning(res.message || 'OTP sent via in-app notification, but email delivery failed.');
      } else {
        setNotice(res.message || 'Verification OTP sent to the customer.');
      }
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err.message || 'Unable to send verification OTP.');
    } finally {
      setRequesting(false);
    }
  };

  const handleRetryEmail = async () => {
    setError('');
    setWarning('');
    setNotice('');
    setRetryingEmail(true);
    try {
      const res = await api.post(`/worker/jobs/${taskId}/otp/retry-email`, {});
      setNotice(res.message || 'Verification OTP email sent to customer.');
      if (onUpdated) await onUpdated();
    } catch (err) {
      setWarning(err.message || 'Email delivery failed. Customer can still view the OTP in notifications.');
    } finally {
      setRetryingEmail(false);
    }
  };

  const emailFailedForPending =
    (isStartPending && job.verification?.startOtpEmailSent === false && Boolean(job.verification?.startOtpEmailError)) ||
    (isCompletionPending && job.verification?.completionOtpEmailSent === false && Boolean(job.verification?.completionOtpEmailError));

  const handleVerifyOtp = async (event, kind) => {
    event.preventDefault();
    const code = digits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter all 6 digits of the OTP.');
      return;
    }
    setError('');
    setNotice('');
    setVerifying(true);
    try {
      const endpoint =
        kind === 'start'
          ? `/worker/jobs/${taskId}/start-otp/verify`
          : `/worker/jobs/${taskId}/completion-otp/verify`;
      const res = await api.post(endpoint, { otp: code });
      setNotice(res.message || 'Verified successfully!');
      setDigits(['', '', '', '', '', '']);
      if (onUpdated) await onUpdated();
    } catch (err) {
      setError(err.message || 'Verification failed. Check the code and try again.');
    } finally {
      setVerifying(false);
    }
  };

  const customerName = job.postedBy?.name || 'Customer';

  return (
    <article className="jvc-card">
      <div className="jvc-head">
        <div>
          <span className="jvc-category">{job.category}</span>
          <h3 className="jvc-title">{job.title}</h3>
          <p className="jvc-meta">
            Customer: <strong>{customerName}</strong>
            {job.location ? ` · ${job.location}` : ''}
            {job.budget !== undefined ? ` · ₹${Number(job.budget).toLocaleString('en-IN')}` : ''}
          </p>
        </div>
        <div className="jvc-badges">
          {job.isOverdue && stage !== 'COMPLETED' && (
            <span className="jvc-badge jvc-badge-overdue" title="Deadline has passed — please complete or coordinate with the requester">
              OVERDUE
            </span>
          )}
          <span className={`jvc-badge jvc-badge-${stageMeta.tone}`}>{stageMeta.label}</span>
        </div>
      </div>

      {job.verification?.startVerifiedAt && stage !== 'COMPLETED' && (
        <div className="jvc-verified-pill">
          <AppIcon name="check" size={12} /> Start Verified ({new Date(job.verification.startVerifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
        </div>
      )}

      {error && <div className="jvc-alert jvc-alert-error" role="alert">{error}</div>}
      {warning && <div className="jvc-alert jvc-alert-warning" role="status">{warning}</div>}
      {notice && <div className="jvc-alert jvc-alert-success" role="status">{notice}</div>}

      {stage === 'NOT_STARTED' && (
        <div className="jvc-action-row">
          <p className="jvc-hint">When you arrive at the service location, request a start OTP from {customerName}.</p>
          <button
            type="button"
            className="jvc-btn jvc-btn-primary"
            disabled={requesting}
            onClick={() => handleRequestOtp('start')}
          >
            {requesting ? 'Sending OTP…' : 'Request Start OTP'}
          </button>
        </div>
      )}

      {stage === 'IN_PROGRESS' && (
        <div className="jvc-action-row">
          <p className="jvc-hint">Work is in progress. Once finished, request a completion OTP from {customerName}.</p>
          <button
            type="button"
            className="jvc-btn jvc-btn-primary"
            disabled={requesting}
            onClick={() => handleRequestOtp('completion')}
          >
            {requesting ? 'Sending OTP…' : 'Request Completion OTP'}
          </button>
        </div>
      )}

      {isOtpEntry && (
        <form
          className="jvc-otp-form"
          onSubmit={(e) => handleVerifyOtp(e, isStartPending ? 'start' : 'completion')}
        >
          <div className="jvc-otp-header">
            <strong>
              {isStartPending ? 'Enter 6-Digit Start OTP' : 'Enter 6-Digit Completion OTP'}
            </strong>
            <span className={`jvc-expiry ${isOtpExpired ? 'expired' : ''}`}>
              {isOtpExpired
                ? 'OTP expired — please resend'
                : `Valid for ${formatCountdown(expiryLeftMs)}`}
            </span>
          </div>

          <div className="jvc-otp-inputs" onPaste={handlePaste}>
            {digits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => { inputRefs.current[idx] = el; }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={1}
                value={digit}
                onChange={(e) => handleDigitChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                aria-label={`${isStartPending ? 'Start' : 'Completion'} OTP digit ${idx + 1}`}
                disabled={verifying}
              />
            ))}
          </div>

          <div className="jvc-otp-actions">
            <button
              type="submit"
              className="jvc-btn jvc-btn-primary"
              disabled={verifying || digits.join('').length !== 6 || isOtpExpired}
            >
              {verifying
                ? 'Verifying…'
                : isStartPending
                  ? 'Verify OTP'
                  : 'Verify Completion'}
            </button>
            <button
              type="button"
              className="jvc-btn jvc-btn-outline"
              disabled={requesting || cooldownLeftSec > 0}
              onClick={() => handleRequestOtp(isStartPending ? 'start' : 'completion')}
            >
              {cooldownLeftSec > 0 ? `Resend OTP (${cooldownLeftSec}s)` : 'Resend OTP'}
            </button>
            {emailFailedForPending && !isOtpExpired && (
              <button
                type="button"
                className="jvc-btn jvc-btn-outline"
                disabled={retryingEmail}
                onClick={handleRetryEmail}
              >
                {retryingEmail ? 'Retrying Email…' : 'Retry Email Delivery'}
              </button>
            )}
          </div>
        </form>
      )}

      {stage === 'AWAITING_REVIEW' && (
        <div className="jvc-status-note jvc-note-review">
          <strong>Completion Verified!</strong> Waiting for {customerName} to submit their review and finalize the job.
        </div>
      )}

      {stage === 'COMPLETED' && (
        <div className="jvc-status-note jvc-note-completed">
          <AppIcon name="verified" size={14} /> Job officially completed and closed.
        </div>
      )}
    </article>
  );
}

