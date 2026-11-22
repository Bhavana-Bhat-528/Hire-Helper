import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import './WorkerSettings.css';
import Button from '../../components/common/Button/Button.jsx';
import Card from '../../components/common/Card/Card.jsx';
import Input from '../../components/common/Input/Input.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../utils/api.js';
import { getFormDraft, saveFormDraft, clearFormDraft, isFormDirty } from '../../utils/formDrafts.js';

const DEFAULT_SETTINGS = {
  notifications: {
    directJobRequests: true,
    applicationUpdates: true,
    taskReminders: false,
    inApp: true,
    email: true,
  },
  jobPreferences: {
    preferredCategories: [],
    preferredLocations: [],
    minimumBudget: 0,
  },
  privacy: {
    profileVisibility: 'public',
  },
  appearance: {
    theme: 'system',
  },
  availability: true,
};

const JOB_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Carpentry',
  'Painting',
  'Home Repair',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

export default function WorkerSettings({ showToast }) {
  const navigate = useNavigate();
  const { user, logout, syncUser } = useAuth();
  const userId = user?._id || user?.id || '';

  const [savedSettings, setSavedSettings] = useState(DEFAULT_SETTINGS);
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [account, setAccount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [newLocation, setNewLocation] = useState('');

  const isDirty = useMemo(() => isFormDirty(settings, savedSettings), [settings, savedSettings]);

  useEffect(() => {
    let ignore = false;

    async function loadSettings() {
      try {
        setLoading(true);
        setError('');
        const data = await api.get('/worker/settings');
        if (ignore) return;
        const serverSettings = data?.settings || {};
        const normalizedServer = {
          notifications: {
            ...DEFAULT_SETTINGS.notifications,
            ...(serverSettings.notifications || {}),
          },
          jobPreferences: {
            ...DEFAULT_SETTINGS.jobPreferences,
            ...(serverSettings.jobPreferences || {}),
            preferredCategories: Array.isArray(serverSettings.jobPreferences?.preferredCategories)
              ? serverSettings.jobPreferences.preferredCategories
              : [],
            preferredLocations: Array.isArray(serverSettings.jobPreferences?.preferredLocations)
              ? serverSettings.jobPreferences.preferredLocations
              : [],
            minimumBudget: Number.isFinite(Number(serverSettings.jobPreferences?.minimumBudget))
              ? Number(serverSettings.jobPreferences.minimumBudget)
              : 0,
          },
          privacy: {
            ...DEFAULT_SETTINGS.privacy,
            ...(serverSettings.privacy || {}),
          },
          appearance: {
            ...DEFAULT_SETTINGS.appearance,
            ...(serverSettings.appearance || {}),
          },
          availability: data?.availability ?? DEFAULT_SETTINGS.availability,
        };

        setSavedSettings(normalizedServer);

        // Check if there is an unsaved draft in sessionStorage for this user
        const draft = getFormDraft(userId, 'worker_settings');
        if (draft) {
          setSettings({
            ...normalizedServer,
            ...draft,
            notifications: {
              ...normalizedServer.notifications,
              ...(draft.notifications || {}),
            },
            jobPreferences: {
              ...normalizedServer.jobPreferences,
              ...(draft.jobPreferences || {}),
            },
            privacy: {
              ...normalizedServer.privacy,
              ...(draft.privacy || {}),
            },
            appearance: {
              ...normalizedServer.appearance,
              ...(draft.appearance || {}),
            },
            availability: typeof draft.availability === 'boolean' ? draft.availability : normalizedServer.availability,
          });
        } else {
          setSettings(normalizedServer);
        }

        if (data?.account) {
          setAccount(data.account);
        }
      } catch (requestError) {
        if (!ignore) {
          setError(requestError.message || 'Unable to load your worker settings.');
        }
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    loadSettings();
    return () => {
      ignore = true;
    };
  }, [userId]);

  // Persist draft to sessionStorage whenever settings change while dirty
  useEffect(() => {
    if (!loading && userId) {
      if (isDirty) {
        saveFormDraft(userId, 'worker_settings', settings);
      } else {
        clearFormDraft(userId, 'worker_settings');
      }
    }
  }, [settings, isDirty, userId, loading]);

  const updateSetting = (section, field, value) => {
    setSettings((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [field]: value,
      },
    }));
  };

  const toggleCategory = (category) => {
    setSettings((current) => {
      const currentCategories = current.jobPreferences.preferredCategories || [];
      const exists = currentCategories.includes(category);
      return {
        ...current,
        jobPreferences: {
          ...current.jobPreferences,
          preferredCategories: exists
            ? currentCategories.filter((item) => item !== category)
            : [...currentCategories, category],
        },
      };
    });
  };

  const addLocation = () => {
    const value = newLocation.trim();
    if (!value) return;
    setSettings((current) => {
      const currentLocations = current.jobPreferences.preferredLocations || [];
      const normalized = value.replace(/\s+/g, ' ');
      if (currentLocations.some((item) => item.toLowerCase() === normalized.toLowerCase())) {
        return current;
      }
      return {
        ...current,
        jobPreferences: {
          ...current.jobPreferences,
          preferredLocations: [...currentLocations, normalized],
        },
      };
    });
    setNewLocation('');
  };

  const removeLocation = (location) => {
    setSettings((current) => ({
      ...current,
      jobPreferences: {
        ...current.jobPreferences,
        preferredLocations: (current.jobPreferences.preferredLocations || []).filter((item) => item !== location),
      },
    }));
  };

  const saveSettings = async (event) => {
    if (event) event.preventDefault();
    if (saving || loading) return;
    try {
      setSaving(true);
      setError('');
      setNotice('');
      const payload = {
        notifications: settings.notifications,
        jobPreferences: settings.jobPreferences,
        privacy: settings.privacy,
        appearance: settings.appearance,
        availability: settings.availability,
      };
      const data = await api.patch('/worker/settings', payload);
      const serverSettings = data?.settings || {};
      const confirmed = {
        notifications: {
          ...DEFAULT_SETTINGS.notifications,
          ...(serverSettings.notifications || {}),
        },
        jobPreferences: {
          ...DEFAULT_SETTINGS.jobPreferences,
          ...(serverSettings.jobPreferences || {}),
          preferredCategories: Array.isArray(serverSettings.jobPreferences?.preferredCategories)
            ? serverSettings.jobPreferences.preferredCategories
            : [],
          preferredLocations: Array.isArray(serverSettings.jobPreferences?.preferredLocations)
            ? serverSettings.jobPreferences.preferredLocations
            : [],
          minimumBudget: Number.isFinite(Number(serverSettings.jobPreferences?.minimumBudget))
            ? Number(serverSettings.jobPreferences.minimumBudget)
            : 0,
        },
        privacy: {
          ...DEFAULT_SETTINGS.privacy,
          ...(serverSettings.privacy || {}),
        },
        appearance: {
          ...DEFAULT_SETTINGS.appearance,
          ...(serverSettings.appearance || {}),
        },
        availability: data?.availability ?? settings.availability,
      };

      setSavedSettings(confirmed);
      setSettings(confirmed);
      clearFormDraft(userId, 'worker_settings');

      if (data?.account) {
        setAccount(data.account);
      }
      if (syncUser && typeof data?.availability === 'boolean') {
        syncUser({
          workerProfile: {
            ...(user?.workerProfile || {}),
            isAvailable: data.availability,
          },
        });
      }
      if (showToast) showToast('Saved Successfully');
      setNotice('Saved Successfully');
    } catch (requestError) {
      setError(requestError.message || 'Unable to save your settings.');
    } finally {
      setSaving(false);
    }
  };

  const discardChanges = () => {
    setSettings(savedSettings);
    clearFormDraft(userId, 'worker_settings');
    setError('');
    setNotice('');
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const accountInfo = account || user;

  return (
    <div className="ws-page">
      <header className="ws-header">
        <div>
          <p className="ws-kicker">Worker account</p>
          <h1>Settings</h1>
        </div>
        <Button type="button" variant="outline" onClick={handleLogout}>
          Logout
        </Button>
      </header>

      {error && <div className="ws-alert ws-alert-error">{error}</div>}
      {notice && <div className="ws-alert ws-alert-success">{notice}</div>}

      <div className="ws-grid">
        <Card className="ws-card">
          <div className="ws-section-head">
            <div>
              <p className="ws-label">Notifications</p>
              <h2>Notification preferences</h2>
            </div>
          </div>

          <div className="ws-toggle-list">
            <label className="ws-toggle-row">
              <span>
                <strong>In-App Notifications</strong>
                <small>Receive notifications and real-time alerts inside the portal.</small>
              </span>
              <button
                type="button"
                className={`ws-toggle ${settings.notifications.inApp !== false ? 'on' : 'off'}`}
                onClick={() => updateSetting('notifications', 'inApp', settings.notifications.inApp === false)}
                aria-label="Toggle in-app notifications"
              >
                <span />
              </button>
            </label>

            <label className="ws-toggle-row">
              <span>
                <strong>Email Notifications</strong>
                <small>Receive email alerts for job invitations, application responses, and task updates.</small>
              </span>
              <button
                type="button"
                className={`ws-toggle ${settings.notifications.email !== false ? 'on' : 'off'}`}
                onClick={() => updateSetting('notifications', 'email', settings.notifications.email === false)}
                aria-label="Toggle email notifications"
              >
                <span />
              </button>
            </label>

            <label className="ws-toggle-row">
              <span>
                <strong>New job invitations</strong>
                <small>Receive alerts when a requester invites you to a job.</small>
              </span>
              <button
                type="button"
                className={`ws-toggle ${settings.notifications.directJobRequests ? 'on' : 'off'}`}
                onClick={() => updateSetting('notifications', 'directJobRequests', !settings.notifications.directJobRequests)}
                aria-label="Toggle new job invitations"
              >
                <span />
              </button>
            </label>

            <label className="ws-toggle-row">
              <span>
                <strong>Application status updates</strong>
                <small>Get notified when a requester responds to your application.</small>
              </span>
              <button
                type="button"
                className={`ws-toggle ${settings.notifications.applicationUpdates ? 'on' : 'off'}`}
                onClick={() => updateSetting('notifications', 'applicationUpdates', !settings.notifications.applicationUpdates)}
                aria-label="Toggle application status updates"
              >
                <span />
              </button>
            </label>

            <label className="ws-toggle-row">
              <span>
                <strong>Task reminders</strong>
                <small>Keep appointment and task reminders enabled when available.</small>
              </span>
              <button
                type="button"
                className={`ws-toggle ${settings.notifications.taskReminders ? 'on' : 'off'}`}
                onClick={() => updateSetting('notifications', 'taskReminders', !settings.notifications.taskReminders)}
                aria-label="Toggle task reminders"
              >
                <span />
              </button>
            </label>
          </div>
        </Card>

        <Card className="ws-card">
          <div className="ws-section-head">
            <div>
              <p className="ws-label">Job preferences</p>
              <h2>Preferred work</h2>
            </div>
          </div>

          <div className="ws-field-block">
            <label className="ws-field-label">Preferred job categories</label>
            <div className="ws-chip-list">
              {JOB_CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  className={`ws-chip ${settings.jobPreferences.preferredCategories.includes(category) ? 'selected' : ''}`}
                  onClick={() => toggleCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>
          </div>

          <div className="ws-field-block">
            <label className="ws-field-label">Preferred locations</label>
            <div className="ws-location-row">
              <input
                type="text"
                value={newLocation}
                onChange={(event) => setNewLocation(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addLocation();
                  }
                }}
                placeholder="Add a location"
                maxLength={120}
              />
              <Button type="button" size="sm" variant="outline" onClick={addLocation}>
                Add
              </Button>
            </div>
            <div className="ws-chip-list ws-location-chips">
              {(settings.jobPreferences.preferredLocations || []).map((location) => (
                <span key={location} className="ws-chip ws-chip-removable">
                  {location}
                  <button type="button" aria-label={`Remove ${location}`} onClick={() => removeLocation(location)}>
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div className="ws-field-block">
            <Input
              label="Minimum expected budget"
              type="number"
              min="0"
              step="100"
              value={settings.jobPreferences.minimumBudget}
              onChange={(event) =>
                updateSetting('jobPreferences', 'minimumBudget', Number(event.target.value || 0))
              }
              placeholder="0"
            />
          </div>
        </Card>

        <Card className="ws-card">
          <div className="ws-section-head">
            <div>
              <p className="ws-label">Availability</p>
              <h2>Availability status</h2>
            </div>
          </div>

          <div className="ws-toggle-row ws-status-row">
            <span>
              <strong>Accepting new job requests</strong>
              <small>{settings.availability ? 'You are currently available for new work.' : 'You are currently unavailable for new work.'}</small>
            </span>
            <button
              type="button"
              className={`ws-toggle ${settings.availability ? 'on' : 'off'}`}
              onClick={() => setSettings((current) => ({ ...current, availability: !current.availability }))}
              aria-label="Toggle accepting new job requests"
            >
              <span />
            </button>
          </div>
        </Card>

        <Card className="ws-card">
          <div className="ws-section-head">
            <div>
              <p className="ws-label">Privacy</p>
              <h2>Profile visibility</h2>
            </div>
          </div>

          <div className="ws-toggle-row">
            <span>
              <strong>Public profile visibility</strong>
              <small>{settings.privacy.profileVisibility === 'private' ? 'Hidden from public provider listings.' : 'Visible to requesters in public provider discovery.'}</small>
            </span>
            <button
              type="button"
              className={`ws-toggle ${settings.privacy.profileVisibility === 'public' ? 'on' : 'off'}`}
              onClick={() =>
                updateSetting('privacy', 'profileVisibility', settings.privacy.profileVisibility === 'public' ? 'private' : 'public')
              }
              aria-label="Toggle public profile visibility"
            >
              <span />
            </button>
          </div>
        </Card>

        <Card className="ws-card">
          <div className="ws-section-head">
            <div>
              <p className="ws-label">Account</p>
              <h2>Account information</h2>
            </div>
          </div>

          <div className="ws-account-list">
            <div><span>Full name</span><strong>{accountInfo?.name || 'Not available'}</strong></div>
            <div><span>Email address</span><strong>{accountInfo?.email || 'Not available'}</strong></div>
            <div><span>Account role</span><strong>{accountInfo?.role === 'jobseeker' ? 'Skilled Worker' : accountInfo?.role || 'Not available'}</strong></div>
            <div><span>Email verification</span><strong>{accountInfo?.isVerified ? 'Verified' : 'Unverified'}</strong></div>
          </div>
        </Card>
      </div>

      <div className="ws-footer">
        {isDirty && (
          <Button type="button" variant="outline" onClick={discardChanges} disabled={saving}>
            Discard changes
          </Button>
        )}
        <Button type="button" variant="primary" onClick={saveSettings} disabled={saving || loading || !isDirty}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}
