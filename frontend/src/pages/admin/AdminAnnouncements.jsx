import { useEffect, useState } from 'react';
import Icon from '../../components/admin/AdminIcons.jsx';
import { PageError, EmptyState, useToast } from '../../components/admin/AdminUI.jsx';
import api from '../../utils/api.js';
import { useAdminData, fmtDate, fmtNumber } from '../../utils/adminUtils.js';

const AUDIENCES = [
  { key: 'all', label: 'All users' },
  { key: 'jobseeker', label: 'Jobseekers' },
  { key: 'business', label: 'Businesses' },
];

const AUDIENCE_LABELS = { all: 'All users', jobseeker: 'Jobseekers', business: 'Businesses' };
const DRAFT_KEY = 'hire_helper_admin_announcement_draft';
const MAX_TITLE = 80;
const MAX_MESSAGE = 280;

export default function AdminAnnouncements() {
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const { toast, showToast } = useToast();

  const sent = useAdminData('/admin/announcements');
  const audienceCount = useAdminData(`/admin/announcements/audience-count?audience=${audience}`);

  // Bring back a saved draft, if there is one
  useEffect(() => {
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (draft) {
        setAudience(draft.audience || 'all');
        setTitle(draft.title || '');
        setMessage(draft.message || '');
      }
    } catch {
      // ignore a broken draft
    }
  }, []);

  const saveDraft = () => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ audience, title, message }));
      showToast('Draft saved in this browser.');
    } catch {
      showToast('Could not save the draft.', 'error');
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim() || !message.trim()) {
      setFormError('Add a title and a message first.');
      return;
    }
    setSending(true);
    try {
      const data = await api.post('/admin/announcements', {
        audience, title: title.trim(), message: message.trim(),
      });
      localStorage.removeItem(DRAFT_KEY);
      setTitle('');
      setMessage('');
      showToast(`Sent to ${fmtNumber(data.announcement.recipients)} people.`);
      sent.reload();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSending(false);
    }
  };

  const people = audienceCount.data?.count;

  return (
    <div className="ad-page">
      <div className="ad-grid-2">
        <form className="card ad-card" onSubmit={handleSend}>
          <div className="ad-card-head">
            <h3 className="ad-card-title"><Icon name="mega" size={18} /> New announcement</h3>
          </div>

          <div className="ad-field">
            <label>Audience</label>
            <div className="ad-segmented" role="radiogroup" aria-label="Audience">
              {AUDIENCES.map((a) => (
                <button
                  key={a.key}
                  type="button"
                  role="radio"
                  aria-checked={audience === a.key}
                  className={audience === a.key ? 'active' : ''}
                  onClick={() => setAudience(a.key)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          <div className="ad-field">
            <label htmlFor="ad-title">Title</label>
            <input
              id="ad-title"
              type="text"
              maxLength={MAX_TITLE}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Announcement title"
            />
          </div>

          <div className="ad-field">
            <div className="ad-field-row">
              <label htmlFor="ad-message">Message</label>
              <span className="ad-counter">{message.length} / {MAX_MESSAGE}</span>
            </div>
            <textarea
              id="ad-message"
              maxLength={MAX_MESSAGE}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your message..."
            />
          </div>

          <p className="ad-form-note">
            {people === undefined
              ? 'Counting recipients...'
              : `Will be sent to about ${fmtNumber(people)} people, as a notification.`}
          </p>
          {formError && <p className="ad-form-error" role="alert">{formError}</p>}

          <div className="ad-form-actions">
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
              <Icon name="send" size={14} /> {sending ? 'Sending...' : 'Send announcement'}
            </button>
            <button type="button" className="btn btn-outline btn-sm" onClick={saveDraft}>
              Save draft
            </button>
          </div>
        </form>

        <div className="ad-page">
          <div className="card ad-card">
            <div className="ad-card-head">
              <h3 className="ad-card-title"><Icon name="bell" size={18} /> Preview</h3>
            </div>
            <p className="ad-sub" style={{ marginBottom: 10 }}>How it will look in the notification bell</p>
            <div className={`ad-preview-item${title || message ? '' : ' faded'}`}>
              <Icon name="bell" size={16} />
              <div>
                {title || message ? `${title.trim() || 'Title'}: ${message.trim() || 'Your message'}` : 'Your announcement will appear here.'}
                <small>just now</small>
              </div>
            </div>
          </div>

          <div className="card ad-card">
            <div className="ad-card-head">
              <h3 className="ad-card-title"><Icon name="send" size={18} /> Sent announcements</h3>
            </div>
            {sent.error && !sent.data && <PageError message={sent.error} onRetry={sent.reload} />}
            {sent.data && sent.data.announcements.length === 0 && (
              <EmptyState icon="mega" text="Nothing sent yet." />
            )}
            {sent.data && sent.data.announcements.length > 0 && (
              <ul className="ad-list">
                {sent.data.announcements.map((a) => (
                  <li key={a._id || a.id} className="ad-list-item">
                    <div className="ad-list-main">
                      <strong>{a.title}</strong>
                      <span>{fmtDate(a.createdAt)} | {fmtNumber(a.recipients)} recipients</span>
                    </div>
                    <span className="ad-pill ad-pill-teal">{AUDIENCE_LABELS[a.audience]}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      {toast}
    </div>
  );
}
