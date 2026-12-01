import { useState, useEffect, useRef, useMemo } from 'react';
import './Settings.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Input from '../components/common/Input/Input.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import Toggle from '../components/common/Toggle/Toggle.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import { getFormDraft, saveFormDraft, clearFormDraft, isFormDirty } from '../utils/formDrafts.js';

export default function Settings({ showToast }) {
  const { user, updateUserProfile, refreshUser } = useAuth();
  const userId = user?._id || user?.id || '';
  const fileInputRef = useRef(null);

  const savedData = useMemo(() => ({
    name: user?.name || '',
    phone: user?.phone || '',
    avatarUrl: user?.avatarUrl || '',
  }), [user?.name, user?.phone, user?.avatarUrl]);

  const [formData, setFormData] = useState(() => {
    const draft = getFormDraft(user?._id || user?.id, 'requester_profile');
    return draft || {
      name: user?.name || '',
      phone: user?.phone || '',
      avatarUrl: user?.avatarUrl || '',
    };
  });

  const [notifPreferences, setNotifPreferences] = useState(() => ({
    inApp: user?.notificationPreferences?.inApp !== false,
    email: user?.notificationPreferences?.email !== false,
  }));
  const [savingNotifs, setSavingNotifs] = useState(false);
  const [notifSuccess, setNotifSuccess] = useState('');

  useEffect(() => {
    if (user?.notificationPreferences) {
      setNotifPreferences({
        inApp: user.notificationPreferences.inApp !== false,
        email: user.notificationPreferences.email !== false,
      });
    }
  }, [user?.notificationPreferences]);

  const handleTogglePreference = async (key) => {
    const nextVal = !notifPreferences[key];
    const prevVal = notifPreferences[key];
    const newPrefs = { ...notifPreferences, [key]: nextVal };
    setNotifPreferences(newPrefs);
    setSavingNotifs(true);
    setNotifSuccess('');
    try {
      await updateUserProfile({
        notificationPreferences: newPrefs,
      });
      const channelLabel = key === 'inApp' ? 'In-App notifications' : 'Email notifications';
      const msg = `${channelLabel} ${nextVal ? 'enabled' : 'disabled'}.`;
      setNotifSuccess(msg);
      if (showToast) showToast(msg);
      setTimeout(() => setNotifSuccess(''), 3000);
    } catch (err) {
      // Revert UI state on failure
      setNotifPreferences((prev) => ({ ...prev, [key]: prevVal }));
      if (showToast) showToast('Failed to save notification preference. Please try again.');
    } finally {
      setSavingNotifs(false);
    }
  };

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Avatar upload state
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState(null);
  const [uploadProvider, setUploadProvider] = useState(null);
  const [showCustomUrl, setShowCustomUrl] = useState(false);

  const isDirty = useMemo(() => isFormDirty(formData, savedData), [formData, savedData]);

  // When user is initially loaded or changes, initialize formData only if no draft exists
  useEffect(() => {
    if (user) {
      const draft = getFormDraft(userId, 'requester_profile');
      if (draft) {
        setFormData(draft);
      } else if (!isDirty) {
        setFormData(savedData);
      }
    }
  }, [user, userId, savedData]);

  // Persist draft to sessionStorage when form is dirty
  useEffect(() => {
    if (userId) {
      if (isDirty) {
        saveFormDraft(userId, 'requester_profile', formData);
      } else {
        clearFormDraft(userId, 'requester_profile');
      }
    }
  }, [formData, isDirty, userId]);

  const initials = formData.name
    ? formData.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  const handleAvatarFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarError('Please select a valid image file (PNG, JPG, WEBP, GIF, SVG).');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setAvatarError('File is too large. Avatar images must be 8MB or smaller.');
      return;
    }

    try {
      setAvatarError(null);
      setUploadingAvatar(true);

      const data = new FormData();
      data.append('image', file);
      data.append('type', 'avatar');

      // Upload directly via user avatar endpoint
      const res = await api.upload('/users/me/avatar', data);

      if (res && res.avatarUrl) {
        setFormData((prev) => ({ ...prev, avatarUrl: res.avatarUrl }));
        setUploadProvider(res.provider || 'cloudinary');
        if (refreshUser) await refreshUser();
        if (showToast) {
          showToast(
            res.provider === 'cloudinary'
              ? 'Profile picture uploaded to Cloudinary!'
              : 'Profile picture updated successfully!'
          );
        }
      }
    } catch (err) {
      console.error('Avatar upload error:', err);
      setAvatarError(err.message || 'Failed to upload profile picture.');
    } finally {
      setUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    try {
      setSaving(true);
      setFormData((prev) => ({ ...prev, avatarUrl: '' }));
      await updateUserProfile({ avatarUrl: '' });
      if (refreshUser) await refreshUser();
      if (showToast) showToast('Profile picture removed.');
    } catch (err) {
      setAvatarError(err.message || 'Failed to remove avatar.');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => {
    setFormData(savedData);
    clearFormDraft(userId, 'requester_profile');
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!formData.name.trim()) {
      setError('Name cannot be empty.');
      return;
    }

    try {
      setSaving(true);
      await updateUserProfile({
        name: formData.name.trim(),
        phone: formData.phone.trim() || undefined,
        avatarUrl: formData.avatarUrl.trim(),
      });
      clearFormDraft(userId, 'requester_profile');
      if (refreshUser) await refreshUser();
      showToast('Profile information successfully saved to server!');
    } catch (err) {
      setError(err.message || 'Failed to update profile settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-container">
      {/* Profile & Contact Details */}
      <Card className="settings-card">
        <h3 className="settings-section-title">Personal Profile</h3>
        <p className="settings-section-desc">
          Update your public requester details, avatar photo, and direct contact numbers.
        </p>

        {error && (
          <div style={{ background: 'var(--coral-soft)', color: '#A8351E', padding: '10px 14px', borderRadius: '8px', marginBottom: '18px', fontSize: '13px' }}>
            {error}
          </div>
        )}

        {avatarError && (
          <div style={{ background: 'var(--coral-soft)', color: '#A8351E', padding: '10px 14px', borderRadius: '8px', marginBottom: '18px', fontSize: '13px' }}>
            {avatarError}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {/* Avatar Section with Direct Upload */}
          <div className="profile-avatar-row">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={handleAvatarFileChange}
              style={{ display: 'none' }}
            />

            <div
              className={`settings-avatar-wrapper ${uploadingAvatar ? 'loading' : ''}`}
              onClick={() => !uploadingAvatar && fileInputRef.current?.click()}
              title="Click to change profile picture"
            >
              <Avatar initials={initials} src={formData.avatarUrl} size={72} />
              <div className="avatar-hover-overlay">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </div>
              {uploadingAvatar && (
                <div className="avatar-loading-overlay">
                  <div className="upload-spinner" />
                </div>
              )}
            </div>

            <div className="avatar-actions-column">
              <div className="avatar-actions-header">
                <span className="avatar-title-text">Profile Picture</span>
                <span className="cloudinary-tag">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z" />
                  </svg>
                  Cloudinary CDN
                </span>
              </div>

              <div className="avatar-buttons-group">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={uploadingAvatar}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploadingAvatar ? 'Uploading...' : 'Upload New Photo'}
                </Button>

                {formData.avatarUrl && (
                  <Button
                    type="button"
                    variant="danger-outline"
                    size="sm"
                    disabled={uploadingAvatar || saving}
                    onClick={handleRemoveAvatar}
                  >
                    Remove Photo
                  </Button>
                )}
              </div>

              <div className="avatar-subtext-row">
                <span className="avatar-help-text">JPG, PNG, GIF or WEBP up to 8MB.</span>
                <button
                  type="button"
                  className="avatar-url-toggle-btn"
                  onClick={() => setShowCustomUrl(!showCustomUrl)}
                >
                  {showCustomUrl ? 'Hide URL link' : 'Use web URL instead'}
                </button>
              </div>

              {showCustomUrl && (
                <div style={{ marginTop: '10px' }}>
                  <Input
                    label="Direct Image URL"
                    type="url"
                    placeholder="https://example.com/photo.jpg"
                    value={formData.avatarUrl}
                    onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
                    helperText="Paste an external direct link to your avatar"
                  />
                </div>
              )}
            </div>
          </div>

          <Input
            label="Full Name *"
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />

          <Input
            label="Email Address (Account Login)"
            type="email"
            value={user?.email || ''}
            disabled
            helperText="Account email cannot be modified directly here"
          />

          <Input
            label="Phone Number"
            type="tel"
            placeholder="+14155552671"
            value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            helperText="Providers will use this to call or message regarding tasks"
          />

          <div className="settings-footer">
            {isDirty && (
              <Button type="button" variant="outline" onClick={handleDiscard} disabled={saving}>
                Discard Changes
              </Button>
            )}
            <Button type="submit" variant="primary" disabled={saving || !isDirty}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Notification Preferences */}
      <Card className="settings-card">
        <h3 className="settings-section-title">Notification Preferences</h3>
        <p className="settings-section-desc">
          Control which notifications and real-time delivery channels you receive.
        </p>

        {notifSuccess && (
          <div style={{ background: '#e2f2e8', color: '#135c37', padding: '10px 14px', borderRadius: '8px', marginBottom: '16px', fontSize: '13px', fontWeight: 600 }}>
            {notifSuccess}
          </div>
        )}

        <div className="toggle-setting-row">
          <div className="toggle-info">
            <h4>In-App Notifications</h4>
            <p>Receive notifications, bell badge counts, and status updates directly inside Hire-Helper</p>
          </div>
          <Toggle
            on={notifPreferences.inApp}
            disabled={savingNotifs}
            onClick={() => handleTogglePreference('inApp')}
          />
        </div>

        <div className="toggle-setting-row">
          <div className="toggle-info">
            <h4>Email Notifications</h4>
            <p>Receive email alerts when service providers apply, accept, or decline your service requests</p>
          </div>
          <Toggle
            on={notifPreferences.email}
            disabled={savingNotifs}
            onClick={() => handleTogglePreference('email')}
          />
        </div>
      </Card>

      {/* Security & Authentication Info */}
      <Card className="settings-card">
        <h3 className="settings-section-title">Account Role & Security</h3>
        <p className="settings-section-desc">
          Your account status within the Hire-Helper platform.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', fontSize: '13px' }}>
          <div style={{ background: 'var(--bg)', padding: '14px', borderRadius: '8px' }}>
            <span style={{ color: 'var(--ink-soft)', display: 'block', marginBottom: '4px' }}>Platform Role</span>
            <strong style={{ color: 'var(--teal-dark)', fontFamily: 'var(--font-primary)' }}>
              {user?.role === 'business' ? 'Service Requester (Business)' : user?.role || 'User'}
            </strong>
          </div>

          <div style={{ background: 'var(--bg)', padding: '14px', borderRadius: '8px' }}>
            <span style={{ color: 'var(--ink-soft)', display: 'block', marginBottom: '4px' }}>Identity Verification</span>
            <strong style={{ color: user?.isVerified ? 'var(--teal)' : 'var(--coral)', fontFamily: 'var(--font-primary)', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              {user?.isVerified ? (
                <>
                  <AppIcon name="verified" size={14} />
                  <span>Verified Account</span>
                </>
              ) : (
                'Pending Verification'
              )}
            </strong>
          </div>
        </div>

        <p style={{ fontSize: '12px', color: 'var(--ink-soft)', marginTop: '16px' }}>
          * Passwords, OTP verification, and multi-factor authentication are managed through the central Hire-Helper authentication gateway.
        </p>
      </Card>
    </div>
  );
}
