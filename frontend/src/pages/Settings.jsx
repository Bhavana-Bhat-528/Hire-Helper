import { useState, useEffect } from 'react';
import './Settings.css';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import Input from '../components/common/Input/Input.jsx';
import Avatar from '../components/common/Avatar/Avatar.jsx';
import Toggle from '../components/common/Toggle/Toggle.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function Settings({ showToast }) {
  const { user, updateUserProfile } = useAuth();

  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    avatarUrl: user?.avatarUrl || '',
  });

  const [notifPreferences, setNotifPreferences] = useState({
    emailOnOffer: true,
    emailOnStatus: true,
    weeklyDigest: false,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        phone: user.phone || '',
        avatarUrl: user.avatarUrl || '',
      });
    }
  }, [user]);

  const initials = formData.name
    ? formData.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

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
          Update your public requester details and direct contact numbers.
        </p>

        {error && (
          <div style={{ background: 'var(--coral-soft)', color: '#A8351E', padding: '10px 14px', borderRadius: '8px', marginBottom: '18px', fontSize: '13px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="profile-avatar-row">
            <Avatar initials={initials} src={formData.avatarUrl} size={64} />
            <div className="avatar-input-group">
              <Input
                label="Profile Picture URL"
                type="url"
                placeholder="https://example.com/photo.jpg"
                value={formData.avatarUrl}
                onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })}
                helperText="Enter a direct link to an image or avatar"
              />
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
            <Button type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Profile Changes'}
            </Button>
          </div>
        </form>
      </Card>

      {/* Notification Preferences */}
      <Card className="settings-card">
        <h3 className="settings-section-title">Notification Preferences</h3>
        <p className="settings-section-desc">
          Control which notifications and real-time alerts you receive.
        </p>

        <div className="toggle-setting-row">
          <div className="toggle-info">
            <h4>New Provider Offers</h4>
            <p>Notify me whenever a service provider submits an offer on my requests</p>
          </div>
          <Toggle
            on={notifPreferences.emailOnOffer}
            onClick={() =>
              setNotifPreferences((prev) => ({ ...prev, emailOnOffer: !prev.emailOnOffer }))
            }
          />
        </div>

        <div className="toggle-setting-row">
          <div className="toggle-info">
            <h4>Task Progress Updates</h4>
            <p>Alert me when an assigned provider begins work or marks a task complete</p>
          </div>
          <Toggle
            on={notifPreferences.emailOnStatus}
            onClick={() =>
              setNotifPreferences((prev) => ({ ...prev, emailOnStatus: !prev.emailOnStatus }))
            }
          />
        </div>

        <div className="toggle-setting-row">
          <div className="toggle-info">
            <h4>Weekly Community Digest</h4>
            <p>Get a summary of trending service providers and neighborhood tasks</p>
          </div>
          <Toggle
            on={notifPreferences.weeklyDigest}
            onClick={() =>
              setNotifPreferences((prev) => ({ ...prev, weeklyDigest: !prev.weeklyDigest }))
            }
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
            <strong style={{ color: 'var(--teal-dark)', fontFamily: 'IBM Plex Mono' }}>
              {user?.role === 'business' ? 'Service Requester (Business)' : user?.role || 'User'}
            </strong>
          </div>

          <div style={{ background: 'var(--bg)', padding: '14px', borderRadius: '8px' }}>
            <span style={{ color: 'var(--ink-soft)', display: 'block', marginBottom: '4px' }}>Identity Verification</span>
            <strong style={{ color: user?.isVerified ? 'var(--teal)' : 'var(--coral)', fontFamily: 'IBM Plex Mono' }}>
              {user?.isVerified ? '✓ Verified Account' : 'Pending Verification'}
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
