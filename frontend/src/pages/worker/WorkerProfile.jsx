import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AppIcon from '../../components/common/AppIcon.jsx';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import RatingReviewsSection from '../../components/reviews/RatingReviewsSection.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../utils/api.js';
import { getFormDraft, saveFormDraft, clearFormDraft, isFormDirty } from '../../utils/formDrafts.js';
import './WorkerProfile.css';

const SKILLS = ['Plumbing', 'Electrical', 'Cleaning', 'Tutoring', 'Delivery', 'Design', 'Other'];
const EMPTY_PROFILE = {
  professionalTitle: '',
  bio: '',
  skills: [],
  experienceYears: 0,
  city: '',
  state: '',
  serviceAreas: [],
  startingRate: null,
  rateType: '',
  languages: [],
  isAvailable: true,
  portfolio: [],
};
const ACCEPTED_IMAGES = 'image/jpeg,image/png,image/webp';

function initials(name = '') {
  return name.split(/\s+/).filter(Boolean).map((part) => part[0]).join('').toUpperCase().slice(0, 2) || 'W';
}

function normalizedProfile(user) {
  return { ...EMPTY_PROFILE, ...(user?.workerProfile || {}) };
}

function makeDraft(user) {
  const profile = normalizedProfile(user);
  return {
    name: user?.name || '',
    phone: user?.phone || '',
    ...profile,
    skills: [...profile.skills],
    serviceAreas: [...profile.serviceAreas],
    languages: [...profile.languages],
  };
}

function rateLabel(profile) {
  if (profile.startingRate === null || profile.startingRate === undefined || profile.startingRate === '') {
    return 'Not provided';
  }
  const rateType = profile.rateType === 'hourly' ? ' / hour' : profile.rateType === 'per_service' ? ' / service' : '';
  return `₹${Number(profile.startingRate).toLocaleString('en-IN')}${rateType}`;
}

function ListEditor({ label, value, onChange, placeholder, maxItems = 20 }) {
  const [entry, setEntry] = useState('');
  const addEntry = () => {
    const next = entry.trim();
    if (!next || value.some((item) => item.toLowerCase() === next.toLowerCase()) || value.length >= maxItems) return;
    onChange([...value, next]);
    setEntry('');
  };

  return (
    <div className="wp-field">
      <label>{label}</label>
      <div className="wp-chip-input">
        <input
          value={entry}
          maxLength={80}
          placeholder={placeholder}
          onChange={(event) => setEntry(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              addEntry();
            }
          }}
        />
        <button type="button" className="wp-button wp-button-muted" onClick={addEntry} disabled={!entry.trim() || value.length >= maxItems}>
          Add
        </button>
      </div>
      {value.length > 0 && (
        <div className="wp-chips">
          {value.map((item) => (
            <span className="wp-chip" key={item}>
              {item}
              <button type="button" aria-label={`Remove ${item}`} onClick={() => onChange(value.filter((current) => current !== item))}>×</button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function ProfilePreview({ user, profile, stats, onClose, onOpenImage }) {
  return (
    <div className="wp-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="wp-preview-modal" role="dialog" aria-modal="true" aria-labelledby="wp-preview-title">
        <header className="wp-modal-header">
          <div>
            <span className="wp-eyebrow">Requester view</span>
            <h2 id="wp-preview-title">Public profile preview</h2>
          </div>
          <button type="button" className="wp-close-button" aria-label="Close preview" onClick={onClose}>×</button>
        </header>
        <div className="wp-preview-hero">
          <Avatar initials={initials(user.name)} src={user.avatarUrl} size={76} />
          <div>
            <h3>{user.name}</h3>
            <p>{profile.professionalTitle || 'Skilled Service Provider'}</p>
            <span className={`wp-availability ${profile.isAvailable ? 'available' : 'unavailable'}`}>
              {profile.isAvailable ? 'Available for work' : 'Unavailable'}
            </span>
          </div>
        </div>
        <div className="wp-preview-content">
          <section>
            <h3>About</h3>
            <p>{profile.bio || 'This worker has not added an introduction yet.'}</p>
          </section>
          <section>
            <h3>Professional details</h3>
            <div className="wp-preview-facts">
              <div><span>Experience</span><strong>{profile.experienceYears} years</strong></div>
              <div><span>Location</span><strong>{[profile.city, profile.state].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
              <div><span>Starting rate</span><strong>{rateLabel(profile)}</strong></div>
              <div><span>Completed jobs</span><strong>{stats.completedJobs || 0}</strong></div>
            </div>
          </section>
          {profile.skills.length > 0 && (
            <section><h3>Skills</h3><div className="wp-chips">{profile.skills.map((skill) => <span className="wp-chip wp-chip-static" key={skill}>{skill}</span>)}</div></section>
          )}
          {profile.serviceAreas.length > 0 && (
            <section><h3>Service areas</h3><div className="wp-chips">{profile.serviceAreas.map((area) => <span className="wp-chip wp-chip-static" key={area}>{area}</span>)}</div></section>
          )}
          {profile.languages.length > 0 && (
            <section><h3>Languages</h3><p>{profile.languages.join(', ')}</p></section>
          )}
          {profile.portfolio.length > 0 && (
            <section>
              <h3>Previous work</h3>
              <div className="wp-portfolio-grid">
                {profile.portfolio.map((image) => (
                  <button type="button" className="wp-portfolio-image" key={image._id || image.url} onClick={() => onOpenImage(image.url)} aria-label="Open portfolio image">
                    <img src={image.url} alt="Previous work sample" />
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
        <footer className="wp-modal-footer"><button type="button" className="wp-button wp-button-primary" onClick={onClose}>Close preview</button></footer>
      </section>
    </div>
  );
}

function ImagePreview({ src, onClose }) {
  return (
    <div className="wp-image-overlay" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <button type="button" className="wp-close-button" aria-label="Close image preview" onClick={onClose}>×</button>
      <img src={src} alt="Expanded portfolio preview" />
    </div>
  );
}

export default function WorkerProfile() {
  const { syncUser } = useAuth();
  const avatarInputRef = useRef(null);
  const portfolioInputRef = useRef(null);
  const [profileData, setProfileData] = useState(null);
  const [draft, setDraft] = useState(null);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [imagePreview, setImagePreview] = useState('');
  const [skillToAdd, setSkillToAdd] = useState('');

  // Worker's own customer reviews (read-only)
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

  const user = profileData?.user;
  const profile = useMemo(() => normalizedProfile(user), [user]);
  const stats = profileData?.stats || { completedJobs: 0, activeJobs: 0 };

  const userId = user?._id || user?.id || '';
  const baseDraft = useMemo(() => (user ? makeDraft(user) : null), [user]);
  const isDirty = useMemo(() => isFormDirty(draft, baseDraft), [draft, baseDraft]);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.get('/worker/profile');
      setProfileData(data);
      const currentUserId = data.user?._id || data.user?.id || '';
      const existingDraft = getFormDraft(currentUserId, 'worker_profile');
      if (existingDraft) {
        setDraft(existingDraft);
        setEditing(true);
      } else {
        setDraft(makeDraft(data.user));
      }
      syncUser(data.user);
    } catch (requestError) {
      setError(requestError.message || 'Unable to load your worker profile.');
    } finally {
      setLoading(false);
    }
  }, [syncUser]);

  const loadMyReviews = useCallback(async (targetPage = 1, append = false) => {
    try {
      if (append) {
        setReviewsLoadingMore(true);
      } else {
        setReviewsLoading(true);
      }
      setReviewsError('');
      const data = await api.get(`/worker/reviews?page=${targetPage}&limit=5`);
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
    } catch (requestError) {
      setReviewsError(requestError.message || 'Unable to load your customer reviews.');
    } finally {
      setReviewsLoading(false);
      setReviewsLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
    loadMyReviews(1, false);
  }, [loadProfile, loadMyReviews]);

  useEffect(() => {
    const onSync = () => loadMyReviews(1, false);
    window.addEventListener('hire-helper:sync', onSync);
    return () => window.removeEventListener('hire-helper:sync', onSync);
  }, [loadMyReviews]);

  // Persist draft to sessionStorage when editing
  useEffect(() => {
    if (userId && editing && draft) {
      if (isDirty) {
        saveFormDraft(userId, 'worker_profile', draft);
      } else {
        clearFormDraft(userId, 'worker_profile');
      }
    }
  }, [draft, editing, isDirty, userId]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const applyProfileResponse = (data) => {
    setProfileData(data);
    if (data.user) {
      setDraft(makeDraft(data.user));
      syncUser(data.user);
    }
    if (data.message) setNotice(data.message);
    setError('');
  };

  const updateDraft = (key, value) => setDraft((current) => ({ ...current, [key]: value }));

  const saveProfile = async (event) => {
    event.preventDefault();
    if (!draft || saving) return;
    setError('');
    if (!draft.name.trim()) {
      setError('Full name is required.');
      return;
    }
    if (draft.phone && !/^\+?[1-9]\d{7,14}$/.test(draft.phone.trim())) {
      setError('Enter a valid phone number, including country code if needed.');
      return;
    }
    if (draft.bio.length > 1000) {
      setError('About me must be 1,000 characters or fewer.');
      return;
    }
    const expNum = Number(draft.experienceYears);
    if (!Number.isFinite(expNum) || expNum < 0 || expNum > 60) {
      setError('Years of experience must be between 0 and 60.');
      return;
    }
    const rateNum = Number(draft.startingRate);
    if (!Number.isFinite(rateNum) || rateNum < 0 || rateNum > 1000000) {
      setError('Starting rate must be a valid non-negative amount.');
      return;
    }
    setSaving(true);
    try {
      const data = await api.patch('/worker/profile', {
        name: draft.name,
        phone: draft.phone,
        workerProfile: {
          professionalTitle: draft.professionalTitle,
          bio: draft.bio,
          skills: draft.skills,
          experienceYears: Number(draft.experienceYears),
          city: draft.city,
          state: draft.state,
          serviceAreas: draft.serviceAreas,
          startingRate: draft.startingRate === '' ? null : draft.startingRate,
          rateType: draft.rateType,
          languages: draft.languages,
          isAvailable: draft.isAvailable,
        },
      });
      clearFormDraft(userId, 'worker_profile');
      applyProfileResponse(data);
      setEditing(false);
    } catch (requestError) {
      setError(requestError.message || 'Unable to save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  const cancelEdit = () => {
    clearFormDraft(userId, 'worker_profile');
    setDraft(makeDraft(user));
    setSkillToAdd('');
    setEditing(false);
    setError('');
  };

  const uploadImage = async (file, type) => {
    if (!file || uploading) return;
    if (!ACCEPTED_IMAGES.split(',').includes(file.type)) {
      setError('Choose a JPEG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Images must be 5 MB or smaller.');
      return;
    }
    const formData = new FormData();
    formData.append('image', file);
    setUploading(type);
    setError('');
    try {
      const endpoint = type === 'avatar' ? '/worker/profile/avatar' : '/worker/profile/portfolio';
      const data = await api.upload(endpoint, formData);
      applyProfileResponse(data);
    } catch (requestError) {
      setError(requestError.message || `Unable to upload ${type === 'avatar' ? 'profile picture' : 'portfolio image'}.`);
    } finally {
      setUploading('');
    }
  };

  const removeAvatar = async () => {
    if (uploading) return;
    setUploading('avatar');
    setError('');
    try {
      applyProfileResponse(await api.delete('/worker/profile/avatar'));
    } catch (requestError) {
      setError(requestError.message || 'Unable to remove profile picture.');
    } finally {
      setUploading('');
    }
  };

  const removePortfolioImage = async (imageId) => {
    if (uploading) return;
    setUploading(imageId);
    setError('');
    try {
      applyProfileResponse(await api.delete(`/worker/profile/portfolio/${imageId}`));
    } catch (requestError) {
      setError(requestError.message || 'Unable to remove portfolio image.');
    } finally {
      setUploading('');
    }
  };

  const toggleAvailability = async () => {
    if (uploading || saving) return;
    setUploading('availability');
    setError('');
    try {
      applyProfileResponse(await api.patch('/worker/profile', {
        workerProfile: { isAvailable: !profile.isAvailable },
      }));
    } catch (requestError) {
      setError(requestError.message || 'Unable to update your availability.');
    } finally {
      setUploading('');
    }
  };

  const addSkill = () => {
    if (skillToAdd && !draft.skills.includes(skillToAdd)) {
      updateDraft('skills', [...draft.skills, skillToAdd]);
      setSkillToAdd('');
    }
  };

  if (loading) {
    return <div className="wp-loading" role="status">Loading your profile…</div>;
  }

  if (!user || !draft) {
    return (
      <div className="wp-page">
        <section className="wp-card wp-page-error" role="alert">
          <h1>Unable to load your profile</h1>
          <p>{error || 'Your worker profile could not be found.'}</p>
          <button type="button" className="wp-button wp-button-primary" onClick={loadProfile}>Retry</button>
        </section>
      </div>
    );
  }

  return (
    <div className="wp-page">
      <header className="wp-page-heading">
        <div><p className="wp-eyebrow">Worker portal</p><h1>My Profile</h1><p>Keep your professional profile current so requesters can find the right skills.</p></div>
        <button type="button" className="wp-button wp-button-outline" onClick={() => setPreviewOpen(true)}>Preview Public Profile</button>
      </header>

      {error && <div className="wp-alert wp-alert-error" role="alert">{error}</div>}
      {notice && <div className="wp-alert wp-alert-success" role="status">{notice}</div>}

      <section className="wp-card wp-hero">
        <div className="wp-hero-person">
          <div className="wp-avatar-wrap">
            <Avatar initials={initials(user.name)} src={user.avatarUrl} size={88} />
            <button type="button" className="wp-avatar-edit" onClick={() => avatarInputRef.current?.click()} disabled={uploading === 'avatar'} aria-label="Change profile picture"><AppIcon name="camera" size={13} /></button>
          </div>
          <input
            ref={avatarInputRef}
            className="wp-visually-hidden"
            type="file"
            accept={ACCEPTED_IMAGES}
            onChange={(event) => { uploadImage(event.target.files?.[0], 'avatar'); event.target.value = ''; }}
          />
          <div className="wp-hero-copy">
            <h2>{user.name}</h2>
            <p className="wp-professional-title">{profile.professionalTitle || 'Skilled Service Provider'}</p>
            <p className="wp-location">{[profile.city, profile.state].filter(Boolean).join(', ') || 'Add your service location'}</p>
            <div className="wp-hero-badges">
              <span className={`wp-availability ${profile.isAvailable ? 'available' : 'unavailable'}`}>
                <i aria-hidden="true" />{profile.isAvailable ? 'Available for work' : 'Unavailable'}
              </span>
              {user.isVerified && <span className="wp-verified">Identity verified</span>}
            </div>
          </div>
        </div>
        <div className="wp-hero-actions">
          {user.avatarUrl && <button type="button" className="wp-link-button" onClick={removeAvatar} disabled={uploading === 'avatar'}>{uploading === 'avatar' ? 'Updating…' : 'Remove photo'}</button>}
          <button type="button" className="wp-button wp-button-primary" onClick={() => { setError(''); setEditing(true); }}>Edit Profile</button>
        </div>
      </section>

      <section className="wp-stats-grid" aria-label="Worker statistics">
        <div className="wp-stat-card"><span className="wp-stat-icon"><AppIcon name="check" size={15} /></span><strong>{stats.completedJobs || 0}</strong><span>Completed jobs</span></div>
        <div className="wp-stat-card"><span className="wp-stat-icon"><AppIcon name="arrowRight" size={15} /></span><strong>{stats.activeJobs || 0}</strong><span>Active jobs</span></div>
        <div className="wp-stat-card"><span className="wp-stat-icon"><AppIcon name="clock" size={15} /></span><strong>{profile.experienceYears || 0}</strong><span>Years of experience</span></div>
        <div className="wp-stat-card">
          <span className="wp-stat-icon" aria-hidden="true">★</span>
          <strong>
            {reviewSummary.reviewCount > 0 && reviewSummary.averageRating !== null
              ? `${Number(reviewSummary.averageRating).toFixed(1)} / 5`
              : 'No reviews yet'}
          </strong>
          <span>
            {reviewSummary.reviewCount > 0
              ? `Your Customer Rating (${reviewSummary.reviewCount} ${reviewSummary.reviewCount === 1 ? 'review' : 'reviews'})`
              : 'Your Customer Rating'}
          </span>
        </div>
      </section>

      <section className="wp-card wp-completeness">
        <div><h2>Profile completeness</h2><p>A complete profile helps requesters choose you with confidence.</p></div>
        <div className="wp-progress-wrap" aria-label={`${profileData.completeness || 0}% complete`}>
          <strong>{profileData.completeness || 0}%</strong>
          <div className="wp-progress"><span style={{ width: `${profileData.completeness || 0}%` }} /></div>
        </div>
      </section>

      <section className="wp-card wp-availability-card">
        <div><h2>Availability</h2><p>This sets whether you are generally open to receiving new work requests.</p></div>
        <button
          type="button"
          className={`wp-toggle${profile.isAvailable ? ' is-on' : ''}`}
          role="switch"
          aria-checked={profile.isAvailable}
          onClick={toggleAvailability}
          disabled={uploading === 'availability'}
        >
          <span />
          <strong>{uploading === 'availability' ? 'Saving…' : profile.isAvailable ? 'Available for Work' : 'Unavailable'}</strong>
        </button>
      </section>

      <section className="wp-card wp-section">
        <div className="wp-section-heading"><div><p className="wp-eyebrow">Account</p><h2>Personal information</h2></div></div>
        <div className="wp-info-grid">
          <div><span>Full name</span><strong>{user.name}</strong></div>
          <div><span>Email address</span><strong>{user.email}</strong><small>Email cannot be changed here.</small></div>
          <div><span>Phone number</span><strong>{user.phone || 'Not provided'}</strong></div>
        </div>
      </section>

      <section className="wp-card wp-section">
        <div className="wp-section-heading"><div><p className="wp-eyebrow">Your expertise</p><h2>Professional details</h2></div></div>
        {profile.bio && <p className="wp-bio">{profile.bio}</p>}
        <div className="wp-info-grid">
          <div><span>Professional title</span><strong>{profile.professionalTitle || 'Not provided'}</strong></div>
          <div><span>Experience</span><strong>{profile.experienceYears} years</strong></div>
          <div><span>Starting rate</span><strong>{rateLabel(profile)}</strong></div>
          <div><span>Location</span><strong>{[profile.city, profile.state].filter(Boolean).join(', ') || 'Not provided'}</strong></div>
        </div>
        {profile.skills.length > 0 && <div className="wp-display-group"><span>Skills</span><div className="wp-chips">{profile.skills.map((skill) => <span className="wp-chip wp-chip-static" key={skill}>{skill}</span>)}</div></div>}
        {profile.serviceAreas.length > 0 && <div className="wp-display-group"><span>Service areas</span><div className="wp-chips">{profile.serviceAreas.map((area) => <span className="wp-chip wp-chip-static" key={area}>{area}</span>)}</div></div>}
        {profile.languages.length > 0 && <div className="wp-display-group"><span>Languages</span><div className="wp-chips">{profile.languages.map((language) => <span className="wp-chip wp-chip-static" key={language}>{language}</span>)}</div></div>}
      </section>

      <section className="wp-card wp-section">
        <div className="wp-section-heading">
          <div><p className="wp-eyebrow">Selected work</p><h2>Work portfolio <span className="wp-count">{profile.portfolio.length}/6</span></h2></div>
          <button type="button" className="wp-button wp-button-outline" disabled={profile.portfolio.length >= 6 || Boolean(uploading)} onClick={() => portfolioInputRef.current?.click()}>
            {uploading === 'portfolio' ? 'Uploading…' : 'Add work photo'}
          </button>
          <input
            ref={portfolioInputRef}
            className="wp-visually-hidden"
            type="file"
            accept={ACCEPTED_IMAGES}
            onChange={(event) => { uploadImage(event.target.files?.[0], 'portfolio'); event.target.value = ''; }}
          />
        </div>
        {profile.portfolio.length === 0 ? (
          <div className="wp-portfolio-empty"><span aria-hidden="true">▧</span><p>Add photos of previous work to show requesters what you can do.</p></div>
        ) : (
          <div className="wp-portfolio-grid">
            {profile.portfolio.map((image) => (
              <div className="wp-portfolio-image" key={image._id || image.url}>
                <button type="button" onClick={() => setImagePreview(image.url)} aria-label="Open portfolio image"><img src={image.url} alt="Previous work sample" /></button>
                <button type="button" className="wp-remove-image" onClick={() => removePortfolioImage(image._id)} disabled={uploading === image._id} aria-label="Remove portfolio image">×</button>
              </div>
            ))}
          </div>
        )}
        <p className="wp-help-text">JPEG, PNG, or WEBP; maximum 5 MB per image. Removing an image removes its profile reference; stored files are not deleted.</p>
      </section>

      <section className="wp-card wp-section">
        <RatingReviewsSection
          id="worker-own-reviews"
          title="Your Customer Rating & Reviews"
          summary={reviewSummary}
          reviews={reviews}
          loading={reviewsLoading}
          loadingMore={reviewsLoadingMore}
          error={reviewsError}
          onRetry={() => loadMyReviews(1, false)}
          hasMore={hasMoreReviews}
          onLoadMore={() => loadMyReviews(reviewPage + 1, true)}
          onCollapse={() => loadMyReviews(1, false)}
        />
      </section>

      {editing && (
        <div className="wp-overlay" role="presentation">
          <section className="wp-edit-modal" role="dialog" aria-modal="true" aria-labelledby="wp-edit-title">
            <header className="wp-modal-header">
              <div><span className="wp-eyebrow">Profile settings</span><h2 id="wp-edit-title">Edit your profile</h2></div>
              <button type="button" className="wp-close-button" aria-label="Cancel editing" onClick={cancelEdit} disabled={saving}>×</button>
            </header>
            <form onSubmit={saveProfile}>
              <div className="wp-edit-fields">
                <div className="wp-form-grid">
                  <label className="wp-field"><span>Full name</span><input required maxLength={80} value={draft.name} onChange={(event) => updateDraft('name', event.target.value)} /></label>
                  <label className="wp-field"><span>Email</span><input value={user.email || ''} readOnly /><small>Email address is read-only.</small></label>
                  <label className="wp-field"><span>Phone number</span><input type="tel" maxLength={16} placeholder="+919876543210" value={draft.phone} onChange={(event) => updateDraft('phone', event.target.value)} /></label>
                  <label className="wp-field"><span>Professional title</span><input maxLength={100} placeholder="e.g. Professional Plumber" value={draft.professionalTitle} onChange={(event) => updateDraft('professionalTitle', event.target.value)} /></label>
                </div>
                <label className="wp-field"><span>About me</span><textarea rows={4} maxLength={1000} value={draft.bio} onChange={(event) => updateDraft('bio', event.target.value)} placeholder="Describe your experience and the services you offer." /><small>{1000 - draft.bio.length} characters remaining</small></label>
                <div className="wp-field">
                  <label htmlFor="wp-skill-select">Skills</label>
                  <div className="wp-chip-input">
                    <select id="wp-skill-select" value={skillToAdd} onChange={(event) => setSkillToAdd(event.target.value)}>
                      <option value="">Select a skill</option>
                      {SKILLS.filter((skill) => !draft.skills.includes(skill)).map((skill) => <option key={skill} value={skill}>{skill}</option>)}
                    </select>
                    <button type="button" className="wp-button wp-button-muted" onClick={addSkill} disabled={!skillToAdd || draft.skills.length >= 7}>Add</button>
                  </div>
                  {draft.skills.length > 0 && <div className="wp-chips">{draft.skills.map((skill) => <span className="wp-chip" key={skill}>{skill}<button type="button" aria-label={`Remove ${skill}`} onClick={() => updateDraft('skills', draft.skills.filter((item) => item !== skill))}>×</button></span>)}</div>}
                </div>
                <div className="wp-form-grid">
                  <label className="wp-field"><span>Years of experience</span><input type="number" min="0" max="60" step="1" value={draft.experienceYears} onChange={(event) => updateDraft('experienceYears', event.target.value)} /></label>
                  <label className="wp-field"><span>City</span><input maxLength={80} value={draft.city} onChange={(event) => updateDraft('city', event.target.value)} /></label>
                  <label className="wp-field"><span>State</span><input maxLength={80} value={draft.state} onChange={(event) => updateDraft('state', event.target.value)} /></label>
                  <label className="wp-field"><span>Starting rate (₹)</span><input type="number" min="0" max="1000000" step="1" value={draft.startingRate ?? ''} onChange={(event) => updateDraft('startingRate', event.target.value)} /></label>
                  <label className="wp-field"><span>Rate type</span><select value={draft.rateType} onChange={(event) => updateDraft('rateType', event.target.value)}><option value="">Choose rate type</option><option value="hourly">Per hour</option><option value="per_service">Per service</option></select></label>
                </div>
                <ListEditor label="Service areas" value={draft.serviceAreas} onChange={(value) => updateDraft('serviceAreas', value)} placeholder="Add a neighborhood, then press Enter" />
                <ListEditor label="Languages" value={draft.languages} onChange={(value) => updateDraft('languages', value)} placeholder="Add a language, then press Enter" />
                <label className="wp-edit-availability"><input type="checkbox" checked={draft.isAvailable} onChange={(event) => updateDraft('isAvailable', event.target.checked)} /><span><strong>Available for Work</strong><small>Let requesters know you are open to receiving requests.</small></span></label>
              </div>
              {error && <div className="wp-alert wp-alert-error" role="alert">{error}</div>}
              <footer className="wp-modal-footer">
                <button type="button" className="wp-button wp-button-outline" onClick={cancelEdit} disabled={saving}>Cancel</button>
                <button type="submit" className="wp-button wp-button-primary" disabled={saving}>{saving ? 'Saving…' : 'Save Changes'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {previewOpen && <ProfilePreview user={user} profile={profile} stats={stats} onClose={() => setPreviewOpen(false)} onOpenImage={setImagePreview} />}
      {imagePreview && <ImagePreview src={imagePreview} onClose={() => setImagePreview('')} />}
    </div>
  );
}
