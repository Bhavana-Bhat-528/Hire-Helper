import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from './AdminIcons.jsx';

// -- Loading, error and empty states (same wording style as the worker pages) --
export function PageSkeleton() {
  return (
    <div className="ad-skeleton" aria-busy="true" aria-label="Loading">
      <div className="ad-skel-row">
        <div className="ad-skel-card" />
        <div className="ad-skel-card" />
        <div className="ad-skel-card" />
        <div className="ad-skel-card" />
      </div>
      <div className="ad-skel-block" />
      <div className="ad-skel-block" style={{ height: 180 }} />
    </div>
  );
}

export function PageError({ message, onRetry }) {
  return (
    <div className="ad-error" role="alert">
      <div className="ad-error-icon"><Icon name="alert" size={30} /></div>
      <h3>Something went wrong</h3>
      <p>{message || 'We could not load this page.'}</p>
      {onRetry && (
        <button type="button" className="ad-retry-btn" onClick={onRetry}>Try again</button>
      )}
    </div>
  );
}

export function EmptyState({ icon = 'search', text }) {
      return (
    <div className="ad-empty">
      <Icon name={icon} size={36} />
      <p>{text}</p>
    </div>
  );
}

// -- Small pieces --
export function RolePill({ role }) {
  const label = role === 'jobseeker' ? 'Jobseeker' : role === 'business' ? 'Business' : role;
  return <span className={`ad-pill ad-pill-${role === 'jobseeker' ? 'teal' : 'amber'}`}>{label}</span>;
}

// invert: a drop is good news (for example, time to first request)
export function Delta({ value, unit = '%', invert = false }) {
  const good = invert ? value <= 0 : value >= 0;
  return (
    <span className={`ad-delta ${good ? 'up' : 'down'}`}>
      {value > 0 ? '+' : ''}{value}{unit}
    </span>
  );
}

export function Tabs({ items, active, onChange }) {
  return (
    <div className="ad-tabs" role="tablist">
      {items.map((item) => (
        <button
          key={item.key}
          type="button"
          role="tab"
          aria-selected={active === item.key}
          className={`ad-tab${active === item.key ? ' active' : ''}`}
          onClick={() => onChange(item.key)}
        >
          {item.label}
          {item.count !== undefined && <span className="ad-tab-count">{item.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Pagination({ page, pages, total, onChange }) {
  if (!total) return null;
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const numbers = [];
  for (let p = start; p <= Math.min(pages, start + 4); p += 1) numbers.push(p);
  return (
    <div className="ad-pagination">
      <span className="ad-pagination-info">{total} in total</span>
      <div className="ad-pagination-buttons">
        <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
          <Icon name="left" size={14} />
        </button>
        {numbers.map((p) => (
          <button
            key={p}
            type="button"
            className={p === page ? 'active' : ''}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ))}
        <button type="button" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Next page">
          <Icon name="right" size={14} />
        </button>
      </div>
    </div>
  );
}

// -- Confirm dialog with an optional or required reason --
export function ConfirmDialog({
  title, text, confirmLabel, danger = true, icon = 'trash',
  reasonRequired = false, askReason = true, busy = false, error = '',
  onConfirm, onCancel,
})
 {
  const [reason, setReason] = useState('');
  const boxRef = useRef(null);
  const tooShort = reasonRequired && reason.trim().length < 3;

  useEffect(() => {
    boxRef.current?.querySelector('textarea')?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return (
    <div className="ad-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onCancel(); }}>
      <div className="ad-modal" role="dialog" aria-modal="true" aria-labelledby="ad-modal-title" ref={boxRef}>
        <div className="ad-modal-head">
          <div className={`ad-modal-icon${danger ? ' danger' : ''}`}><Icon name={icon} size={20} /></div>
          <div>
            <h3 id="ad-modal-title">{title}</h3>
            <p>{text}</p>
          </div>
        </div>

        {askReason && (
          <div className="ad-modal-field">
            <label htmlFor="ad-reason">
              Reason {reasonRequired ? '(saved to the activity log)' : '(optional)'}
            </label>
            <textarea
              id="ad-reason"
              rows={3}
              maxLength={200}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why is this being done?"
            />
          </div>
        )}

        {error && <p className="ad-modal-error" role="alert">{error}</p>}
        <div className="ad-modal-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn btn-sm ${danger ? 'btn-danger-solid' : 'btn-primary'}`}
            onClick={() => onConfirm(reason.trim())}
            disabled={busy || tooShort}
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// -- Toast --
export function useToast() {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const showToast = useCallback((message, type = 'success') => {
    clearTimeout(timer.current);
    setToast({ message, type });
    timer.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);
  const node = toast ? (
    <div className={`ad-toast ${toast.type}`} role="status">
      <Icon name={toast.type === 'error' ? 'alert' : 'check'} size={16} />
      {toast.message}
    </div>
  ) : null;
  
  return { toast: node, showToast };
}

