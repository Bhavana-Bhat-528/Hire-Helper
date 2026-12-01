import { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import './WorkerLayout.css';
import AppShell from '../layout/AppShell.jsx';
import AppIcon from '../common/AppIcon.jsx';
import Avatar from '../common/Avatar/Avatar.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../utils/api.js';

const NAV_ITEMS = [
  {
    label: 'Dashboard',
    to: '/worker/dashboard',
    icon: <AppIcon name="dashboard" variant="nav" />,
    ready: true,
  },
  {
    label: 'Explore Jobs',
    to: '/worker/jobs',
    icon: <AppIcon name="exploreJobs" variant="nav" />,
    ready: true,
  },
  {
    label: 'Incoming Requests',
    to: '/worker/requests',
    icon: <AppIcon name="incomingRequests" variant="nav" />,
    ready: true,
  },
  {
    label: 'My Schedule',
    to: '/worker/schedule',
    icon: <AppIcon name="schedule" variant="nav" />,
    ready: true,
  },
  {
    label: 'My Profile',
    to: '/worker/profile',
    icon: <AppIcon name="profile" variant="nav" />,
    ready: true,
  },
  {
    label: 'Notifications',
    to: '/worker/notifications',
    icon: <AppIcon name="notifications" variant="nav" />,
    ready: true,
  },
  {
    label: 'Settings',
    to: '/worker/settings',
    icon: <AppIcon name="settings" variant="nav" />,
    ready: true,
  },
];

const PAGE_TITLES = {
  '/worker/dashboard': 'Dashboard',
  '/worker/jobs': 'Explore Jobs',
  '/worker/requests': 'Incoming Requests',
  '/worker/schedule': 'My Schedule',
  '/worker/profile': 'My Profile',
  '/worker/notifications': 'Notifications',
  '/worker/settings': 'Settings',
};

export default function WorkerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifRef = useRef(null);

  const initials = user?.name
    ? user.name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : 'W';
  const isAvailable = user?.workerProfile?.isAvailable !== false;

  const pageTitle = (() => {
    if (PAGE_TITLES[location.pathname]) return PAGE_TITLES[location.pathname];
    if (/^\/worker\/jobs\/.+/.test(location.pathname)) return 'Job Details';
    return 'Worker Portal';
  })();

  const loadNotifs = useCallback(async () => {
    try {
      const data = await api.get('/notifications');
      if (data?.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // silent — notifications are non-critical
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadNotifs();
      const id = setInterval(loadNotifs, 15000);
      return () => clearInterval(id);
    }
  }, [user, loadNotifs]);

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    const handleSync = () => loadNotifs();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadNotifs();
      }
    };

    window.addEventListener('hire-helper:sync', handleSync);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('hire-helper:sync', handleSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadNotifs]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all', {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // silent
    }
  };

  const closeSidebar = () => setMobileOpen(false);
  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const navContent = NAV_ITEMS.map((item) => (
    <NavLink
      key={item.to}
      to={item.to}
      className={({ isActive }) =>
        `app-shell-nav-item${isActive ? ' active' : ''}${!item.ready ? ' disabled' : ''}`
      }
      aria-label={item.ready ? item.label : `${item.label} (coming soon)`}
      {...(!item.ready
        ? {
          onClick: (e) => {
            e.preventDefault();
            closeSidebar();
          },
        }
        : { onClick: closeSidebar })}
    >
      {item.icon}
      <span className="app-shell-nav-label">{item.label}</span>
      {item.label === 'Notifications' && unreadCount > 0 && (
        <span className="app-shell-nav-badge" aria-label={`${unreadCount} unread`}>
          {unreadCount}
        </span>
      )}
      {!item.ready && (
        <span className="app-shell-nav-tag" aria-label="Coming soon">
          Soon
        </span>
      )}
    </NavLink>
  ));

  const topbarRight = (
    <>
      <div
        className={`worker-status-pill${isAvailable ? '' : ' unavailable'}`}
        aria-label={`Availability status: ${isAvailable ? 'Available' : 'Unavailable'}`}
      >
        <div className="worker-status-dot" aria-hidden="true" />
        <span>{isAvailable ? 'Available' : 'Unavailable'}</span>
      </div>

      <div style={{ position: 'relative' }} ref={notifRef}>
        <button
          className="worker-notif-btn"
          onClick={() => setNotifOpen((o) => !o)}
          aria-label={`Notifications${unreadCount > 0 ? ` — ${unreadCount} unread` : ''}`}
          aria-expanded={notifOpen}
        >
          <AppIcon name="notificationsRegular" size={17} />
          {unreadCount > 0 && (
            <span className="worker-notif-badge" aria-hidden="true">{unreadCount}</span>
          )}
        </button>

        {notifOpen && (
          <div className="worker-notif-dropdown" role="region" aria-label="Notifications">
            <h4>
              <span>Notifications</span>
              {unreadCount > 0 && (
                <button className="worker-mark-read-btn" onClick={handleMarkAllRead}>
                  Mark all read
                </button>
              )}
            </h4>
            {notifications.length === 0 ? (
              <p style={{ fontSize: '13px', color: 'var(--ink-soft)', margin: '16px 0', textAlign: 'center' }}>
                No notifications yet.
              </p>
            ) : (
              <>
                {notifications.slice(0, 5).map((n) => (
                  <div
                    key={n._id || n.id}
                    className={`worker-notif-item${n.isRead ? ' read' : ' unread'}`}
                    onClick={async () => {
                      if (!n.isRead && (n._id || n.id)) {
                        try {
                          await api.patch(`/notifications/${n._id || n.id}/read`, {});
                          setNotifications((prev) =>
                            prev.map((item) =>
                              (item._id || item.id) === (n._id || n.id)
                                ? { ...item, isRead: true }
                                : item
                            )
                          );
                          setUnreadCount((c) => Math.max(0, c - 1));
                        } catch {
                          // quiet
                        }
                      }
                      if (n.relatedRequest) {
                        navigate('/worker/requests');
                      } else if (n.relatedTask) {
                        const relId = typeof n.relatedTask === 'object' ? (n.relatedTask._id || n.relatedTask.id) : n.relatedTask;
                        navigate(`/worker/jobs/${relId}`);
                      } else {
                        navigate('/worker/notifications');
                      }
                      setNotifOpen(false);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                      {!n.isRead && <span className="worker-notif-dot" aria-hidden="true" />}
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: n.isRead ? 400 : 600 }}>{n.message}</div>
                        <div className="worker-notif-date">
                          {new Date(n.createdAt).toLocaleDateString()} at{' '}
                          {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="worker-notif-dropdown-footer">
                  <button
                    type="button"
                    className="worker-notif-view-all-btn"
                    onClick={() => {
                      navigate('/worker/notifications');
                      setNotifOpen(false);
                    }}
                  >
                    View All Notifications &rarr;
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <button
        className="worker-avatar-btn"
        onClick={() => navigate('/worker/profile')}
        aria-label="View profile"
      >
        <Avatar initials={initials} src={user?.avatarUrl} size={34} />
      </button>
    </>
  );

  const userStatusIndicator = (
    <div
      className={`worker-availability-dot${isAvailable ? '' : ' unavailable'}`}
      title={isAvailable ? 'Available' : 'Unavailable'}
      aria-label={`Status: ${isAvailable ? 'Available' : 'Unavailable'}`}
    />
  );

  return (
    <AppShell
      portalLabel="Worker Portal"
      navGroupTitle="Main Menu"
      navContent={navContent}
      user={user}
      userRoleLabel="Skilled Worker"
      userStatusIndicator={userStatusIndicator}
      onLogout={handleLogout}
      pageTitle={pageTitle}
      topbarRight={topbarRight}
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      sidebarAriaLabel="Worker navigation"
    >
      <Outlet />
    </AppShell>
  );
}
