import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  ClipboardList,
  PlusCircle,
  Users,
  Bell,
  Settings as SettingsIcon,
  LogOut,
  Menu,
  Plus,
  Check,
  X,
  ArrowRight,
} from 'lucide-react';
import './UserLayout.css';
import SidebarItem from '../common/SidebarItem/SidebarItem.jsx';
import Avatar from '../common/Avatar/Avatar.jsx';
import Button from '../common/Button/Button.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import api from '../../utils/api.js';

export default function UserLayout({ currentTab, onNavigate, children, toast, onClearToast }) {
  const { user, stats, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifContainerRef = useRef(null);

  useEffect(() => {
    if (!notifDropdownOpen) return;

    function handleClickOutside(event) {
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target)) {
        setNotifDropdownOpen(false);
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setNotifDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [notifDropdownOpen]);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await api.get('/notifications');
      if (data && data.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (e) {
      // quiet error on notification poll
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadNotifications();
      const interval = setInterval(loadNotifications, 15000);
      return () => clearInterval(interval);
    }
  }, [user, loadNotifications]);

  useEffect(() => {
    const handleSync = () => {
      loadNotifications();
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadNotifications();
      }
    };

    window.addEventListener('hire-helper:sync', handleSync);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('hire-helper:sync', handleSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [loadNotifications]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/read-all', {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {
      console.error('Error marking all notifications read:', e);
    }
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'U';

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  const getPageTitle = () => {
    switch (currentTab) {
      case 'feed':
        return 'Home';
      case 'my-requests':
        return 'My Requests';
      case 'task-details':
        return 'Request Details';
      case 'submit-request':
        return 'Submit a Request';
      case 'providers':
        return 'Service Providers';
      case 'provider-profile':
        return 'Provider Profile';
      case 'notifications':
        return 'Notifications';
      case 'settings':
        return 'Account Settings';
      default:
        return 'Hire-Helper';
    }
  };

  return (
    <div className="app-container">
      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`app-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="brand-section">
          <div className="brand-logo-icon">H</div>
          <div className="brand-text">
            <h1>Hire-Helper</h1>
            <p>Everyday Services</p>
          </div>
        </div>

        <nav className="nav-section" aria-label="Main navigation">
          <div className="nav-group-title">Workspace</div>

          <SidebarItem
            active={currentTab === 'feed'}
            onClick={() => {
              onNavigate('feed');
              setMobileMenuOpen(false);
            }}
          >
            <Home size={17} strokeWidth={1.85} />
            <span>Feed</span>
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'my-requests' || currentTab === 'task-details'}
            onClick={() => {
              onNavigate('my-requests');
              setMobileMenuOpen(false);
            }}
          >
            <ClipboardList size={17} strokeWidth={1.85} />
            <span>My Requests</span>
            {stats?.activeRequests > 0 && (
              <span className="nav-badge">{stats.activeRequests}</span>
            )}
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'submit-request'}
            onClick={() => {
              onNavigate('submit-request');
              setMobileMenuOpen(false);
            }}
          >
            <PlusCircle size={17} strokeWidth={1.85} />
            <span>Submit a Request</span>
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'providers' || currentTab === 'provider-profile'}
            onClick={() => {
              onNavigate('providers');
              setMobileMenuOpen(false);
            }}
          >
            <Users size={17} strokeWidth={1.85} />
            <span>Service Providers</span>
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'notifications'}
            onClick={() => {
              onNavigate('notifications');
              setMobileMenuOpen(false);
            }}
          >
            <Bell size={17} strokeWidth={1.85} />
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="nav-badge">{unreadCount}</span>
            )}
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'settings'}
            onClick={() => {
              onNavigate('settings');
              setMobileMenuOpen(false);
            }}
          >
            <SettingsIcon size={17} strokeWidth={1.85} />
            <span>Settings</span>
          </SidebarItem>
        </nav>

        <div className="sidebar-footer">
          <div className="user-profile-badge">
            <Avatar initials={initials} src={user?.avatarUrl} size={34} />
            <div className="user-profile-info">
              <div className="user-name">{user?.name || 'Loading...'}</div>
              <div className="user-role-tag">Member</div>
            </div>
          </div>
          <button className="user-signout-btn" type="button" onClick={handleLogout}>
            <LogOut size={15} strokeWidth={1.85} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="app-main">
        <header className="app-header">
          <div className="header-title-wrap">
            <button
              className="menu-toggle-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={18} strokeWidth={2} />
            </button>
            <h2 className="header-title">{getPageTitle()}</h2>
          </div>

          <div className="header-actions">
            <div ref={notifContainerRef} style={{ position: 'relative' }}>
              <button
                className="notification-btn"
                onClick={() => setNotifDropdownOpen((prev) => !prev)}
                aria-label="View notifications"
                aria-expanded={notifDropdownOpen}
              >
                <Bell size={18} strokeWidth={1.85} />
                {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
              </button>

              {notifDropdownOpen && (
                <div className="notification-dropdown">
                  <h4>
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="notif-mark-read-btn"
                        onClick={handleMarkAllRead}
                      >
                        Mark all read
                      </button>
                    )}
                  </h4>

                  {notifications.length === 0 ? (
                    <p style={{ fontSize: '13px', color: 'var(--ink-soft)', margin: '18px 0', textAlign: 'center' }}>
                      You are all caught up.
                    </p>
                  ) : (
                    <>
                      {notifications.slice(0, 5).map((n) => (
                        <div
                          key={n._id || n.id}
                          className={`notif-item ${n.isRead ? 'read' : 'unread'}`}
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
                              } catch (e) {
                                // quiet
                              }
                            }
                            if (n.relatedTask) {
                              const relId = typeof n.relatedTask === 'object' ? (n.relatedTask._id || n.relatedTask.id) : n.relatedTask;
                              if (relId) {
                                onNavigate('task-details', relId);
                              } else {
                                onNavigate('my-requests');
                              }
                            } else {
                              onNavigate('notifications');
                            }
                            setNotifDropdownOpen(false);
                          }}
                          style={{ cursor: 'pointer' }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                            {!n.isRead && <span className="notif-popup-dot" aria-hidden="true" />}
                            <div style={{ flex: 1 }}>
                              {(n.type === 'START_OTP_REQUESTED' || n.type === 'COMPLETION_OTP_REQUESTED') && (
                                <span
                                  style={{
                                    display: 'inline-block',
                                    fontSize: '10px',
                                    fontWeight: 600,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.04em',
                                    padding: '2px 7px',
                                    borderRadius: '4px',
                                    marginBottom: '4px',
                                    background: n.type === 'START_OTP_REQUESTED' ? 'var(--sage)' : 'var(--terracotta-soft)',
                                    color: n.type === 'START_OTP_REQUESTED' ? 'var(--forest)' : '#8E501E',
                                  }}
                                >
                                  {n.type === 'START_OTP_REQUESTED' ? 'Work Start Code' : 'Completion Code'}
                                </span>
                              )}
                              <div style={{ fontWeight: n.isRead ? 400 : 600, lineHeight: 1.4 }}>{n.message}</div>
                              {n.otpCode && (
                                <div
                                  style={{
                                    marginTop: '6px',
                                    padding: '5px 10px',
                                    borderRadius: '6px',
                                    background: 'var(--sage)',
                                    border: '1px solid rgba(18, 63, 58, 0.2)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    fontFamily: 'var(--font-primary)',
                                    fontVariantNumeric: 'tabular-nums',
                                  }}
                                >
                                  <span style={{ fontSize: '11px', color: 'var(--forest)', fontWeight: 600 }}>OTP:</span>
                                  <strong style={{ fontSize: '15px', letterSpacing: '3px', color: 'var(--forest-deep)' }}>{n.otpCode}</strong>
                                </div>
                              )}
                              {!n.otpCode && n.otpExpiredOrUsed && (
                                <div style={{ marginTop: '4px', fontSize: '11px', color: 'var(--ink-soft)' }}>
                                  Verification code expired or already used
                                </div>
                              )}
                              <div className="notif-date">
                                {new Date(n.createdAt).toLocaleDateString()} at{' '}
                                {new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                      <div className="notif-dropdown-footer">
                        <button
                          type="button"
                          className="notif-view-all-btn"
                          onClick={() => {
                            onNavigate('notifications');
                            setNotifDropdownOpen(false);
                          }}
                        >
                          <span>View All Notifications</span>
                          <ArrowRight size={14} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {currentTab !== 'submit-request' && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => onNavigate('submit-request')}
              >
                <Plus size={15} strokeWidth={2.2} />
                <span>New Request</span>
              </Button>
            )}
          </div>
        </header>

        <main className="page-viewport">{children}</main>
      </div>

      {toast && (
        <div className="toast-banner">
          <Check size={16} strokeWidth={2.5} color="var(--terracotta)" />
          <span>{toast}</span>
          <button
            type="button"
            className="toast-close-btn"
            onClick={onClearToast}
            aria-label="Dismiss notification"
          >
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
