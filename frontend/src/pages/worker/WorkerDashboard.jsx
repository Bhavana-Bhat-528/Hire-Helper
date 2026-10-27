import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './WorkerDashboard.css';
import Avatar from '../../components/common/Avatar/Avatar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../utils/api.js';

// ── Development Preview Mode ────────────────────────────────────────────────
//
// Enabled by setting VITE_WORKER_PREVIEW=true in frontend/.env.local
//
// HOW TO ENABLE:
//   1. Create (or open) frontend/.env.local
//   2. Add the line:  VITE_WORKER_PREVIEW=true
//   3. Restart the Vite dev server (npm run dev)
//
// HOW TO DISABLE:
//   Remove the line or set VITE_WORKER_PREVIEW=false and restart.
//
// IMPORTANT: Preview mode is only active in development (import.meta.env.DEV).
// It is NEVER active in production builds. It does NOT bypass backend security.
// No sample data is written to MongoDB. API calls are simply skipped and clearly
// labelled sample data is shown for visual testing only.

const PREVIEW_MODE =
  import.meta.env.DEV &&
  import.meta.env.VITE_WORKER_PREVIEW === 'true';

// ── Preview sample data ─────────────────────────────────────────────────────
// Used ONLY when PREVIEW_MODE is true. Never reaches the backend or MongoDB.

function _isoToday(h = 9, m = 0) {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}
function _isoDay(offsetDays, h = 10, m = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}
function _dayKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().split('T')[0];
}

const PREVIEW_DATA = (() => {
  const todayAppts = [
    {
      _id: 'prev-appt-1',
      title: 'Kitchen Plumbing Repair',
      category: 'Plumbing',
      location: 'MG Road, Bengaluru',
      status: 'In Progress',
      scheduledStart: _isoToday(9, 0),
      scheduledEnd:   _isoToday(11, 30),
      postedBy: { name: 'Priya Sharma', avatarUrl: '' },
    },
    {
      _id: 'prev-appt-2',
      title: 'Ceiling Fan Installation',
      category: 'Electrical',
      location: 'Koramangala, Bengaluru',
      status: 'Open',
      scheduledStart: _isoToday(14, 0),
      scheduledEnd:   _isoToday(15, 30),
      postedBy: { name: 'Rahul Mehta', avatarUrl: '' },
    },
  ];

  const weeklySchedule = {
    [_dayKey(0)]: todayAppts,
    [_dayKey(2)]: [
      {
        _id: 'prev-appt-3',
        title: 'AC Servicing',
        category: 'HVAC',
        location: 'Whitefield, Bengaluru',
        status: 'Open',
        scheduledStart: _isoDay(2, 10, 0),
        scheduledEnd:   _isoDay(2, 12, 0),
        postedBy: { name: 'Anika Verma', avatarUrl: '' },
      },
    ],
    [_dayKey(4)]: [
      {
        _id: 'prev-appt-4',
        title: 'Bathroom Tile Repair',
        category: 'Masonry',
        location: 'Indiranagar, Bengaluru',
        status: 'Open',
        scheduledStart: _isoDay(4, 11, 0),
        scheduledEnd:   _isoDay(4, 13, 0),
        postedBy: { name: 'Sunita Patel', avatarUrl: '' },
      },
    ],
  };

  const pendingRequests = [
    {
      _id: 'prev-req-1',
      status: 'pending',
      requestType: 'direct_invitation',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      task: {
        title: 'Electrical Panel Upgrade',
        category: 'Electrical',
        budget: 4500,
        location: 'HSR Layout, Bengaluru',
        deadline: _isoDay(5),
        description: 'Need to upgrade the main electrical panel from 60A to 100A. Must be completed before next week.',
        postedBy: { name: 'Vikram Nair', avatarUrl: '' },
      },
    },
    {
      _id: 'prev-req-2',
      status: 'pending',
      requestType: 'direct_invitation',
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      task: {
        title: 'Water Heater Installation',
        category: 'Plumbing',
        budget: 2800,
        location: 'Jayanagar, Bengaluru',
        deadline: _isoDay(7),
        description: 'Install a new 15-litre instant water heater in the bathroom. Old unit will be removed.',
        postedBy: { name: 'Meena Krishnan', avatarUrl: '' },
      },
    },
    {
      _id: 'prev-req-3',
      status: 'pending',
      requestType: 'direct_invitation',
      createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      task: {
        title: 'Carpentry: Wardrobe Fix',
        category: 'Carpentry',
        budget: 1200,
        location: 'Marathahalli, Bengaluru',
        deadline: _isoDay(3),
        description: 'Wardrobe door hinges need replacement; one shelf bracket has come loose.',
        postedBy: { name: 'Arjun Das', avatarUrl: '' },
      },
    },
  ];

  const recentActivities = [
    {
      _id: 'prev-act-1',
      type: 'REQUEST_RECEIVED',
      message: 'New service request from Vikram Nair for Electrical Panel Upgrade.',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
      isRead: false,
    },
    {
      _id: 'prev-act-2',
      type: 'TASK_COMPLETED',
      message: 'You completed "Pipe Leak Fix" for Ritu Agarwal.',
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      isRead: true,
    },
    {
      _id: 'prev-act-3',
      type: 'REQUEST_RECEIVED',
      message: 'New service request from Meena Krishnan for Water Heater Installation.',
      createdAt: new Date(Date.now() - 1.2 * 24 * 60 * 60 * 1000).toISOString(),
      isRead: false,
    },
    {
      _id: 'prev-act-4',
      type: 'REQUEST_ACCEPTED',
      message: 'Your application for "AC Servicing" was accepted.',
      createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      isRead: true,
    },
    {
      _id: 'prev-act-5',
      type: 'TASK_COMPLETED',
      message: 'You completed "Ceiling Fan Replacement" for Suresh Babu.',
      createdAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
      isRead: true,
    },
  ];

  const unscheduledJobs = [
    { _id: 'prev-unsched-1', title: 'Bathroom Tile Grout Repair', category: 'Masonry', status: 'Open' },
    { _id: 'prev-unsched-2', title: 'Inverter Battery Replacement', category: 'Electrical', status: 'In Progress' },
  ];

  return {
    worker: {
      name: 'Dev Tester (Preview)',
      email: 'dev.tester@hirehelper.test',
      avatarUrl: '',
      role: 'jobseeker',
    },
    stats: {
      pendingRequests: 3,
      upcomingJobs: 2,
      completedJobs: 12,
      freeSlots: null,
    },
    todaySchedule: todayAppts,
    weeklySchedule,
    unscheduledJobs,
    pendingRequests,
    recentActivities,
    availabilityConfigured: false,
  };
})();

// ── Helpers ────────────────────────────────────────────────────────────────

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatDate(d = new Date()) {
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function fmtTime(isoStr) {
  if (!isoStr) return '—';
  return new Date(isoStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function relativeTime(isoStr) {
  if (!isoStr) return '';
  const diff = Date.now() - new Date(isoStr).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const day = Math.floor(h / 24);
  return `${day}d ago`;
}

function buildWeekDays(anchorDate) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(anchorDate);
    d.setDate(anchorDate.getDate() + i);
    days.push(d);
  }
  return days;
}

function isSameDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getActivityColor(type) {
  switch (type) {
    case 'REQUEST_RECEIVED': return 'amber';
    case 'REQUEST_ACCEPTED': return 'green';
    case 'REQUEST_REJECTED': return 'coral';
    case 'TASK_COMPLETED':   return 'teal';
    default: return 'blue';
  }
}

function ActivityIcon({ type }) {
  const color = getActivityColor(type);
  const icons = {
    REQUEST_RECEIVED: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
    REQUEST_ACCEPTED: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
    REQUEST_REJECTED: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ),
    TASK_COMPLETED: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    ),
  };
  const icon = icons[type] || (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
  return <div className={`wd-activity-icon ${color}`}>{icon}</div>;
}

// ── Skeleton ────────────────────────────────────────────────────────────────

function DashboardSkeleton() {
  return (
    <div className="wd-skeleton" aria-label="Loading dashboard…" aria-busy="true">
      <div className="wd-skel-block" style={{ height: 120 }} />
      <div className="wd-skel-row">
        <div className="wd-skel-card" />
        <div className="wd-skel-card" />
        <div className="wd-skel-card" />
        <div className="wd-skel-card" />
      </div>
      <div className="wd-skel-block" />
      <div className="wd-skel-block" style={{ height: 200 }} />
    </div>
  );
}

// ── Stat Card ───────────────────────────────────────────────────────────────

function StatCard({ icon, value, label, sub, colorClass, isNull }) {
  return (
    <div className="wd-stat-card" role="region" aria-label={label}>
      <div className={`wd-stat-icon-wrap ${colorClass}`} aria-hidden="true">{icon}</div>
      <div className="wd-stat-body">
        <div className={`wd-stat-value${isNull ? ' null-val' : ''}`} aria-label={`${label}: ${isNull ? 'Not configured' : value}`}>
          {isNull ? '—' : value}
        </div>
        <div className="wd-stat-label">{label}</div>
        <div className="wd-stat-sub">{sub}</div>
      </div>
    </div>
  );
}

// ── Quick Action Card ───────────────────────────────────────────────────────

function QuickCard({ icon, colorClass, label, desc, onClick }) {
  return (
    <button className="wd-quick-card" onClick={onClick} aria-label={label}>
      <div className={`wd-quick-icon ${colorClass}`} aria-hidden="true">{icon}</div>
      <div className="wd-quick-label">{label}</div>
      <div className="wd-quick-desc">{desc}</div>
    </button>
  );
}

// ── Main Dashboard ─────────────────────────────────────────────────────────

export default function WorkerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(PREVIEW_MODE ? PREVIEW_DATA : null);
  const [loading, setLoading] = useState(!PREVIEW_MODE);
  // errorStatus: null | 401 | 403 | 'other'
  const [errorStatus, setErrorStatus] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);
  const mountedRef = useRef(true);

  // Selected week day for schedule view (defaults to today)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [selectedDay, setSelectedDay] = useState(today);
  const weekDays = buildWeekDays(today);

  const loadDashboard = useCallback(async () => {
    // Preview mode skips all API calls
    if (PREVIEW_MODE) return;

    try {
      setLoading(true);
      setErrorStatus(null);
      setErrorMessage(null);
      const result = await api.get('/worker/dashboard');
      if (mountedRef.current) {
        setData(result);
      }
    } catch (err) {
      if (mountedRef.current) {
        const status = err.status;
        if (status === 401) {
          setErrorStatus(401);
          setErrorMessage(
            'Authentication required. Your session has expired or no valid login token was found. ' +
            'Please log in with a worker account to access this dashboard.'
          );
        } else if (status === 403) {
          setErrorStatus(403);
          setErrorMessage(
            'Access denied. The currently logged-in account does not have permission to access the worker portal. ' +
            'Please log in with a skilled worker (jobseeker) account.'
          );
        } else {
          setErrorStatus('other');
          setErrorMessage(err.message || 'Unable to load your dashboard.');
        }
      }
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    loadDashboard();
    return () => { mountedRef.current = false; };
  }, [loadDashboard]);

  // Derive schedule for selected day from weeklySchedule map
  const getScheduleForDay = (day) => {
    if (!data?.weeklySchedule) return [];
    const key = day.toISOString().split('T')[0];
    return data.weeklySchedule[key] || [];
  };

  const selectedDayAppts = getScheduleForDay(selectedDay);

  const workerName = data?.worker?.name || user?.name || 'Worker';
  const initials = workerName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  if (loading) return <DashboardSkeleton />;

  // ── Authentication / Authorization error states ────────────────────────────
  if (errorStatus === 401) {
    return (
      <div className="wd-error wd-error--auth" role="alert">
        <div className="wd-error-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
        </div>
        <h3>Authentication Required</h3>
        <p>{errorMessage}</p>
        <p className="wd-error-note">
          <strong>Note:</strong> The authentication system is currently being integrated by your team.
          Once you log in with a valid worker account, this dashboard will load your real data.
        </p>
        {import.meta.env.DEV && (
          <p className="wd-error-dev">
            💡 <strong>Development tip:</strong> Enable preview mode by adding{' '}
            <code>VITE_WORKER_PREVIEW=true</code> to <code>frontend/.env.local</code> and
            restarting the dev server.
          </p>
        )}
      </div>
    );
  }

  if (errorStatus === 403) {
    return (
      <div className="wd-error wd-error--forbidden" role="alert">
        <div className="wd-error-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
          </svg>
        </div>
        <h3>Access Denied</h3>
        <p>{errorMessage}</p>
      </div>
    );
  }

  if (errorStatus === 'other') {
    return (
      <div className="wd-error" role="alert">
        <div className="wd-error-icon" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h3>Unable to load your dashboard</h3>
        <p>{errorMessage}</p>
        <button className="wd-retry-btn" onClick={loadDashboard}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polyline points="23 4 23 10 17 10" />
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          Retry
        </button>
      </div>
    );
  }

  const { stats = {}, pendingRequests = [], recentActivities = [], availabilityConfigured, unscheduledJobs = [] } = data || {};

  return (
    <div className="wd-root">

      {/* ── Development Preview Banner ── */}
      {PREVIEW_MODE && (
        <div className="wd-preview-banner" role="status" aria-label="Development preview mode active">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <strong>Development Preview</strong> — Showing sample data.
          Set <code>VITE_WORKER_PREVIEW=true</code> in <code>frontend/.env.local</code> to enable.
          This banner is never shown in production.
        </div>
      )}

      {/* ── Welcome Banner ── */}
      <section className="wd-banner" aria-label="Welcome banner">
        <div className="wd-banner-text">
          <p className="wd-banner-greeting">
            {getGreeting()}, {workerName.split(' ')[0]}!
          </p>
          <p className="wd-banner-sub">Here&apos;s what&apos;s happening with your work today.</p>
          <span className="wd-banner-date">{formatDate()}</span>
        </div>
        <div className="wd-banner-right">
          <div className="wd-banner-avatar">
            <Avatar initials={initials} src={data?.worker?.avatarUrl || user?.avatarUrl} size={68} />
          </div>
          <div className="wd-avail-badge">
            <span className="wd-avail-dot" aria-hidden="true" />
            Available
          </div>
        </div>
      </section>

      {/* ── Stats Row ── */}
      <section className="wd-stats-row" aria-label="Dashboard statistics">
        <StatCard
          colorClass="amber"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          }
          value={stats.pendingRequests ?? 0}
          label="Pending Requests"
          sub="Requests awaiting your response"
        />
        <StatCard
          colorClass="blue"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          }
          value={stats.upcomingJobs ?? 0}
          label="Upcoming Jobs"
          sub="Scheduled appointments"
        />
        <StatCard
          colorClass="green"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          }
          value={stats.completedJobs ?? 0}
          label="Completed Jobs"
          sub="Successfully finished tasks"
        />
        <StatCard
          colorClass="teal"
          isNull={!availabilityConfigured || stats.freeSlots === null}
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          }
          value={stats.freeSlots ?? 0}
          label="Free Slots"
          sub={availabilityConfigured ? 'Available appointment slots' : 'Configure in My Schedule'}
        />
      </section>

      {/* ── Today's Schedule & Weekly Overview ── */}
      <section className="wd-section" aria-label="Schedule">
        <div className="wd-section-header">
          <h2 className="wd-section-title">Today&apos;s Schedule</h2>
          <button
            className="wd-section-action"
            onClick={() => navigate('/worker/schedule')}
            aria-label="View full schedule"
          >
            View Full Schedule →
          </button>
        </div>

        <div className="wd-schedule-body">
          {/* Weekly strip */}
          <div className="wd-week-strip" role="tablist" aria-label="Select a day">
            {weekDays.map((day) => {
              const isToday = isSameDay(day, today);
              const isSelected = isSameDay(day, selectedDay);
              const hasAppts = getScheduleForDay(day).length > 0;
              return (
                <button
                  key={day.toISOString()}
                  className={`wd-week-day${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}`}
                  onClick={() => setSelectedDay(day)}
                  role="tab"
                  aria-selected={isSelected}
                  aria-label={`${day.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}${isToday ? ' (today)' : ''}${hasAppts ? ' — has appointments' : ''}`}
                >
                  <span className="wd-week-day-name">
                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                  </span>
                  <span className="wd-week-day-num">{day.getDate()}</span>
                  {hasAppts && <span className="wd-week-dot" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {/* Timeline for selected day */}
          <div className="wd-timeline" role="tabpanel" aria-label={`Schedule for ${selectedDay.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`}>
            {selectedDayAppts.length === 0 ? (
              <div className="wd-timeline-empty">
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <p>No scheduled appointments for this day.</p>
                <span style={{ fontSize: '12px', color: 'var(--ink-soft)' }}>
                  Booked appointments will appear here once scheduling is configured.
                </span>
              </div>
            ) : (
              selectedDayAppts.map((appt) => (
                <article key={appt._id || appt.id} className="wd-appt-card">
                  <div className="wd-appt-time">
                    <div>{fmtTime(appt.scheduledStart)}</div>
                    <div>→ {fmtTime(appt.scheduledEnd)}</div>
                  </div>
                  <div className="wd-appt-info">
                    <div className="wd-appt-title">{appt.title}</div>
                    <div className="wd-appt-meta">
                      {appt.postedBy?.name && <span>{appt.postedBy.name}</span>}
                      {appt.location && <span>📍 {appt.location}</span>}
                      {appt.category && (
                        <span className="wd-appt-badge">{appt.category}</span>
                      )}
                    </div>
                  </div>
                </article>
              ))
            )}
          </div>

          {/* Unscheduled assigned jobs */}
          {unscheduledJobs.length > 0 && (
            <div className="wd-unscheduled">
              <div className="wd-unscheduled-title">Unscheduled Jobs</div>
              {unscheduledJobs.map((job) => (
                <div key={job._id || job.id} className="wd-unsched-item">
                  <span className="wd-unsched-dot" aria-hidden="true" />
                  <span className="wd-unsched-name">{job.title}</span>
                  <span className="wd-unsched-cat">{job.category}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ── New Service Requests & Recent Activity (2-column) ── */}
      <div className="wd-bottom-grid">

        {/* Pending Requests Preview */}
        <section className="wd-section" aria-label="New service requests">
          <div className="wd-section-header">
            <h2 className="wd-section-title">New Service Requests</h2>
            <button
              className="wd-section-action"
              onClick={() => navigate('/worker/requests')}
              aria-label="View all requests"
            >
              View All →
            </button>
          </div>

          {pendingRequests.length === 0 ? (
            <div className="wd-empty" role="status">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
              <p>You don&apos;t have any new service requests right now.</p>
            </div>
          ) : (
            <div className="wd-requests-grid">
              {pendingRequests.map((req) => {
                const task = req.task || {};
                const customer = task.postedBy || {};
                const custInitials = customer.name
                  ? customer.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
                  : '?';
                return (
                  <article key={req._id || req.id} className="wd-req-card">
                    <div className="wd-req-avatar-col">
                      <Avatar initials={custInitials} src={customer.avatarUrl} size={40} />
                      <span className="wd-req-pending-badge">Pending</span>
                    </div>
                    <div className="wd-req-body">
                      <div className="wd-req-header">
                        <h3 className="wd-req-title">{task.title || 'Untitled Request'}</h3>
                        <span className="wd-req-date">{relativeTime(req.createdAt)}</span>
                      </div>
                      {customer.name && (
                        <div className="wd-req-customer">From {customer.name}</div>
                      )}
                      {task.description && (
                        <p className="wd-req-desc">{task.description}</p>
                      )}
                      <div className="wd-req-meta">
                        {task.category && (
                          <span className="wd-req-meta-item">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                              <line x1="7" y1="7" x2="7.01" y2="7" />
                            </svg>
                            {task.category}
                          </span>
                        )}
                        {task.location && (
                          <span className="wd-req-meta-item">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                            {task.location}
                          </span>
                        )}
                        {task.budget !== undefined && (
                          <span className="wd-req-budget">₹{task.budget}</span>
                        )}
                        {task.deadline && (
                          <span className="wd-req-meta-item">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            Due {new Date(task.deadline).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="wd-section" aria-label="Recent activity">
          <div className="wd-section-header">
            <h2 className="wd-section-title">Recent Activity</h2>
          </div>

          {recentActivities.length === 0 ? (
            <div className="wd-empty" role="status">
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              <p>No activity yet. Once work begins, events will appear here.</p>
            </div>
          ) : (
            <div className="wd-activity-list">
              {recentActivities.map((act) => (
                <div key={act._id || act.id} className="wd-activity-item">
                  <ActivityIcon type={act.type} />
                  <div className="wd-activity-body">
                    <div className="wd-activity-msg">{act.message}</div>
                    <div className="wd-activity-time">{relativeTime(act.createdAt)}</div>
                  </div>
                  {!act.isRead && (
                    <div className="wd-activity-unread" aria-label="Unread notification" />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ── Quick Actions ── */}
      <section className="wd-section" aria-label="Quick actions">
        <div className="wd-section-header">
          <h2 className="wd-section-title">Quick Actions</h2>
        </div>
        <div className="wd-quick-grid">
          <QuickCard
            colorClass="teal"
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            }
            label="Explore Available Jobs"
            desc="Discover new work opportunities near you."
            onClick={() => navigate('/worker/jobs')}
          />
          <QuickCard
            colorClass="amber"
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            }
            label="View Incoming Requests"
            desc="Review requests from customers."
            onClick={() => navigate('/worker/requests')}
          />
          <QuickCard
            colorClass="blue"
            icon={
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
            }
            label="Manage Availability"
            desc="Update your working schedule and free slots."
            onClick={() => navigate('/worker/schedule')}
          />
        </div>
      </section>

    </div>
  );
}
