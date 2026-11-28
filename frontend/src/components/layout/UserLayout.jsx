import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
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

  // Close dropdown on outside click or Escape key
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
        return 'Activity & Feed';
      case 'my-requests':
        return 'My Requests';
      case 'submit-request':
        return 'Submit a New Request';
      case 'providers':
        return 'Service Providers';
      case 'provider-profile':
        return 'Provider Profile';
      case 'notifications':
        return 'Notifications';
      case 'settings':
        return 'Account Settings';
      default:
        return 'Dashboard';
    }
  };

  return (
    <div className="app-container">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div className="sidebar-backdrop" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`app-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="brand-section">
          <div className="brand-logo-icon">H</div>
          <div className="brand-text">
            <h1>Hire-Helper</h1>
            <p>Everyday Services Solved</p>
          </div>
        </div>

        <div className="nav-section">
          <div className="nav-group-title">User Portal</div>

          <SidebarItem
            active={currentTab === 'feed'}
            onClick={() => {
              onNavigate('feed');
              setMobileMenuOpen(false);
            }}
          >
            <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
            <span>Feed</span>
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'my-requests'}
            onClick={() => {
              onNavigate('my-requests');
              setMobileMenuOpen(false);
            }}
          >
            <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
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
            <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
            <span>Submit a Request</span>
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'providers' || currentTab === 'provider-profile'}
            onClick={() => {
              onNavigate('providers');
              setMobileMenuOpen(false);
            }}
          >
            <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>Service Providers</span>
          </SidebarItem>

          <SidebarItem
            active={currentTab === 'notifications'}
            onClick={() => {
              onNavigate('notifications');
              setMobileMenuOpen(false);
            }}
          >
            <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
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
            <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
            <span>Settings</span>
          </SidebarItem>
        </div>

        <div className="sidebar-footer">
          <div className="user-profile-badge">
            <Avatar initials={initials} src={user?.avatarUrl} size={36} />
            <div className="user-profile-info">
              <div className="user-name">{user?.name || 'Loading user...'}</div>
              <div className="user-role-tag">Service Requester</div>
            </div>
          </div>
          <button className="user-signout-btn" type="button" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Container */}
      <div className="app-main">
        {/* Sticky Header */}
        <header className="app-header">
          <div className="header-title-wrap">
            <button
              className="menu-toggle-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
            >
              ☰
            </button>
            <h2 className="header-title">{getPageTitle()}</h2>
          </div>

          <div className="header-actions">
            {/* Notification Bell */}
            <div ref={notifContainerRef} style={{ position: 'relative' }}>
              <button
                className="notification-btn"
                onClick={() => setNotifDropdownOpen((prev) => !prev)}
                aria-label="View notifications"
                aria-expanded={notifDropdownOpen}
              >
                <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
              </button>

              {notifDropdownOpen && (
                <div className="notification-dropdown">
                  <h4>
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={handleMarkAllRead}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--teal)',
                          fontSize: '12px',
                          cursor: 'pointer',
                          fontWeight: 600,
                        }}
                      >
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
                                    fontWeight: 700,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.05em',
                                    padding: '2px 8px',
                                    borderRadius: '999px',
                                    marginBottom: '4px',
                                    background: n.type === 'START_OTP_REQUESTED' ? '#E6F4EF' : '#FEF3C7',
                                    color: n.type === 'START_OTP_REQUESTED' ? '#0A413D' : '#92400E',
                                  }}
                                >
                                  {n.type === 'START_OTP_REQUESTED' ? 'Work Start Verification' : 'Work Completion Verification'}
                                </span>
                              )}
                              <div style={{ fontWeight: n.isRead ? 400 : 600 }}>{n.message}</div>
                              {n.otpCode && (
                                <div
                                  style={{
                                    marginTop: '6px',
                                    padding: '6px 10px',
                                    borderRadius: '8px',
                                    background: '#ECFDF5',
                                    border: '1px solid #A7F3D0',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    fontFamily: 'IBM Plex Mono, monospace',
                                  }}
                                >
                                  <span style={{ fontSize: '11px', color: '#065F46', fontWeight: 600 }}>OTP:</span>
                                  <strong style={{ fontSize: '16px', letterSpacing: '3px', color: '#064E3B' }}>{n.otpCode}</strong>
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
                          View All Notifications &rarr;
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Quick Action Button */}
            {currentTab !== 'submit-request' && (
              <Button
                variant="accent"
                size="sm"
                onClick={() => onNavigate('submit-request')}
              >
                <svg className="icn" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>New Request</span>
              </Button>
            )}
          </div>
        </header>

        {/* Dynamic Page Viewport */}
        <main className="page-viewport">{children}</main>
      </div>

      {/* Floating Action / Confirmation Toast */}
      {toast && (
        <div className="toast-banner">
          <svg className="icn" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--marigold)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{toast}</span>
          <button
            onClick={onClearToast}
            style={{
              background: 'none',
              border: 'none',
              color: '#B9D4CF',
              cursor: 'pointer',
              marginLeft: '8px',
              fontSize: '16px',
            }}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
