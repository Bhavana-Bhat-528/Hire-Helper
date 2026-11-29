import { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';

import '../common/Card/Card.css';
import '../common/Button/Button.css';
import '../common/Input/Input.css';
import './AdminLayout.css';
import './admin.css';

import AppShell from '../layout/AppShell.jsx';
import Avatar from '../common/Avatar/Avatar.jsx';
import Icon from './AdminIcons.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../utils/api.js';
import { initialsOf } from '../../utils/adminUtils.js';

const NAV_ITEMS = [
  { label: 'Overview', to: '/admin/dashboard', icon: 'grid' },
  { label: 'Users', to: '/admin/users', icon: 'user' },
  { label: 'Tasks', to: '/admin/tasks', icon: 'clipboard' },
  { label: 'Analytics', to: '/admin/analytics', icon: 'chart' },
  { label: 'Announcements', to: '/admin/announcements', icon: 'mega' },
  { label: 'Activity log', to: '/admin/activity', icon: 'pulse' },
];

const PAGE_TITLES = {
  '/admin/dashboard': 'Overview',
  '/admin/users': 'Users',
  '/admin/tasks': 'Tasks',
  '/admin/analytics': 'Analytics',
  '/admin/announcements': 'Announcements',
  '/admin/activity': 'Activity log',
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [query, setQuery] = useState('');
  const notifRef = useRef(null);
  const searchRef = useRef(null);
  const initials = initialsOf(user?.name || 'Admin');
  const pageTitle = PAGE_TITLES[location.pathname] || 'Admin Portal';

  const loadNotifs = useCallback(async () => {
    try {
      const data = await api.get('/notifications');
      if (data?.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // silent: notifications are non-critical
    }
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    loadNotifs();
    const id = setInterval(loadNotifs, 15000);
    return () => clearInterval(id);
  }, [user, loadNotifs]);

  useEffect(() => {
    const handleSync = () => loadNotifs();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') loadNotifs();
    };
    window.addEventListener('hire-helper:sync', handleSync);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('hire-helper:sync', handleSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadNotifs]);

  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    function onKey(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all', {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // silent
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const term = query.trim();
    if (!term) return;
    const target = location.pathname.startsWith('/admin/tasks') ? '/admin/tasks' : '/admin/users';
    navigate(`${target}?search=${encodeURIComponent(term)}`);
    setQuery('');
    searchRef.current?.blur();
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
      className={({ isActive }) => `app-shell-nav-item${isActive ? ' active' : ''}`}
      onClick={closeSidebar}
    >
      <Icon name={item.icon} />
      <span className="app-shell-nav-label">{item.label}</span>
    </NavLink>
  ));

  const topbarRight = (
    <>
      <form className="admin-search" onSubmit={handleSearch} role="search">
        <Icon name="search" size={15} />
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search users, tasks"
          aria-label="Search users or tasks"
        />
        <kbd>Ctrl K</kbd>
      </form>

      <div style={{ position: 'relative' }} ref={notifRef}>
        <button
          className="admin-notif-btn"
          onClick={() => setNotifOpen((o) => !o)}
          aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
          aria-expanded={notifOpen}
        >
          <Icon name="bell" />
          {unreadCount > 0 && (
            <span className="admin-notif-badge" aria-hidden="true">{unreadCount}</span>
          )}
        </button>
        {notifOpen && (
          <div className="admin-notif-dropdown" role="region" aria-label="Notifications">
            <h4>
              <span>Notifications</span>
              {unreadCount > 0 && (
                <button className="admin-mark-read-btn" onClick={handleMarkAllRead}>
                  Mark all read
                </button>
              )}
            </h4>

            {notifications.length === 0 ? (
              <p className="admin-notif-empty">No notifications yet.</p>
            ) : (
              notifications.slice(0, 10).map((n) => (
                <div key={n._id || n.id} className={`admin-notif-item${n.isRead ? ' read' : ''}`}>
                  <div>{n.message}</div>
                  <div className="admin-notif-date">
                    {new Date(n.createdAt).toLocaleDateString()} at{' '}
                    {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <Avatar initials={initials} src={user?.avatarUrl} size={34} />
    </>
  );

  return (
    <AppShell
      portalLabel="Admin Portal"
      navGroupTitle="Manage"
      navContent={navContent}
      user={user}
      userRoleLabel="Administrator"
      onLogout={handleLogout}
      pageTitle={pageTitle}
      topbarRight={topbarRight}
      mobileOpen={mobileOpen}
      onMobileOpenChange={setMobileOpen}
      sidebarAriaLabel="Admin navigation"
    >
      <Outlet />
    </AppShell>
  );
}
