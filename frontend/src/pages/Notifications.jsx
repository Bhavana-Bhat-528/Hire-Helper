import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import './Notifications.css';
import AppIcon from '../components/common/AppIcon.jsx';
import Card from '../components/common/Card/Card.jsx';
import Button from '../components/common/Button/Button.jsx';
import FilterPill from '../components/common/FilterPill/FilterPill.jsx';
import api from '../utils/api.js';

const FILTERS = ['All', 'Unread', 'Read'];

export default function Notifications({ portalType = 'user', onNavigate, showToast }) {
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeFilter, setActiveFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionInProgress, setActionInProgress] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.get('/notifications?limit=100');
      if (data && data.notifications) {
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.error('Error fetching notifications:', err);
      setError(err.message || 'Could not load notifications');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    const onSync = () => loadNotifications();
    window.addEventListener('hire-helper:sync', onSync);
    return () => window.removeEventListener('hire-helper:sync', onSync);
  }, [loadNotifications]);

  const triggerSync = () => {
    window.dispatchEvent(new CustomEvent('hire-helper:sync'));
  };

  const handleMarkAsRead = async (notifId, e) => {
    if (e) e.stopPropagation();
    try {
      setActionInProgress(`read-${notifId}`);
      await api.patch(`/notifications/${notifId}/read`, {});
      setNotifications((prev) =>
        prev.map((n) =>
          (n._id || n.id) === notifId ? { ...n, isRead: true, readAt: new Date() } : n
        )
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      triggerSync();
      if (showToast) showToast('Notification marked as read');
    } catch (err) {
      console.error('Error marking notification as read:', err);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      setActionInProgress('mark-all');
      await api.patch('/notifications/read-all', {});
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true, readAt: new Date() })));
      setUnreadCount(0);
      triggerSync();
      if (showToast) showToast('All notifications marked as read');
    } catch (err) {
      console.error('Error marking all notifications as read:', err);
      alert(`Could not mark all as read: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleDelete = async (notifId, e) => {
    if (e) e.stopPropagation();
    try {
      setActionInProgress(`delete-${notifId}`);
      await api.delete(`/notifications/${notifId}`);
      const deletedItem = notifications.find((n) => (n._id || n.id) === notifId);
      setNotifications((prev) => prev.filter((n) => (n._id || n.id) !== notifId));
      if (deletedItem && !deletedItem.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      triggerSync();
      if (showToast) showToast('Notification removed');
    } catch (err) {
      console.error('Error deleting notification:', err);
      alert(`Could not delete notification: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleClearAll = async () => {
    try {
      setActionInProgress('clear-all');
      await api.delete('/notifications/clear-all');
      setNotifications([]);
      setUnreadCount(0);
      triggerSync();
      setShowClearConfirm(false);
      if (showToast) showToast('All notifications cleared');
    } catch (err) {
      console.error('Error clearing notifications:', err);
      alert(`Could not clear notifications: ${err.message}`);
    } finally {
      setActionInProgress(null);
    }
  };

  const handleNotificationClick = async (n) => {
    const notifId = n._id || n.id;
    // Mark as read in background if unread
    if (!n.isRead && notifId) {
      handleMarkAsRead(notifId);
    }

    // Determine navigation target
    if (portalType === 'user') {
      if (n.relatedTask) {
        const taskId = typeof n.relatedTask === 'object' ? (n.relatedTask._id || n.relatedTask.id) : n.relatedTask;
        if (taskId) {
          if (onNavigate) {
            onNavigate('task-details', taskId);
          } else {
            navigate(`/user/requests/${taskId}`);
          }
          return;
        }
      }
      if (onNavigate) {
        onNavigate('my-requests');
      } else {
        navigate('/user/requests');
      }
    } else {
      // Worker portal navigation
      if (n.relatedRequest) {
        navigate('/worker/requests');
      } else if (n.relatedTask) {
        const taskId = typeof n.relatedTask === 'object' ? (n.relatedTask._id || n.relatedTask.id) : n.relatedTask;
        navigate(`/worker/jobs/${taskId}`);
      } else {
        navigate('/worker/dashboard');
      }
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'REQUEST_RECEIVED':
        return { symbol: <AppIcon name="incomingRequests" size={16} />, chipClass: 'received' };
      case 'REQUEST_ACCEPTED':
        return { symbol: <AppIcon name="handshake" size={16} />, chipClass: 'accepted' };
      case 'REQUEST_REJECTED':
        return { symbol: <AppIcon name="error" size={16} />, chipClass: 'rejected' };
      case 'TASK_COMPLETED':
        return { symbol: <AppIcon name="verified" size={16} />, chipClass: 'completed' };
      default:
        return { symbol: <AppIcon name="notifications" size={16} />, chipClass: 'general' };
    }
  };

  const filteredNotifications = notifications.filter((n) => {
    if (activeFilter === 'Unread') return !n.isRead;
    if (activeFilter === 'Read') return n.isRead;
    return true;
  });

  const readCount = notifications.length - unreadCount;

  return (
    <div className="notifications-page-container">
      {/* Header Card */}
      <div className="notifications-header-card">
        <div className="notifications-title-area">
          <div className="notifications-heading-row">
            <h2>Notifications</h2>
            <span className={`notifications-unread-badge ${unreadCount === 0 ? 'all-read' : ''}`}>
              {unreadCount === 0 ? 'All caught up' : `${unreadCount} unread`}
            </span>
          </div>
          <p className="notifications-subtitle">
            Stay updated with your activities, incoming applications, and service requests.
          </p>
        </div>

        <div className="notifications-header-actions">
          {unreadCount > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={Boolean(actionInProgress)}
              onClick={handleMarkAllRead}
            >
              <AppIcon name="check" size={13} />
              <span>{actionInProgress === 'mark-all' ? 'Marking...' : 'Mark All as Read'}</span>
            </Button>
          )}

          {notifications.length > 0 && (
            <Button
              variant="danger-outline"
              size="sm"
              disabled={Boolean(actionInProgress)}
              onClick={() => setShowClearConfirm(true)}
            >
              Clear All
            </Button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="notifications-filter-bar">
        {FILTERS.map((filter) => {
          const count =
            filter === 'All'
              ? notifications.length
              : filter === 'Unread'
                ? unreadCount
                : readCount;

          return (
            <FilterPill
              key={filter}
              active={activeFilter === filter}
              onClick={() => setActiveFilter(filter)}
            >
              {filter} ({count})
            </FilterPill>
          );
        })}
      </div>

      {/* Main List */}
      {loading ? (
        <Card style={{ padding: '48px', textAlign: 'center', color: 'var(--ink-soft)' }}>
          <p>Loading notifications from server...</p>
        </Card>
      ) : error ? (
        <Card style={{ padding: '36px', textAlign: 'center' }}>
          <p style={{ color: 'var(--coral)', marginBottom: '16px' }}>{error}</p>
          <Button variant="outline" size="sm" onClick={loadNotifications}>
            Retry
          </Button>
        </Card>
      ) : filteredNotifications.length === 0 ? (
        <div className="notifications-empty-card">
          <div className="notifications-empty-icon">
            <AppIcon name="notificationsRegular" size={22} />
          </div>
          <h3>
            {activeFilter === 'Unread'
              ? 'No unread notifications'
              : activeFilter === 'Read'
                ? 'No read notifications'
                : 'No notifications yet'}
          </h3>
          <p>
            {activeFilter === 'Unread'
              ? 'All of your notifications have been marked as read.'
              : 'When you receive service requests, applications, or updates, they will appear right here.'}
          </p>
          {activeFilter !== 'All' && (
            <Button variant="outline" size="sm" onClick={() => setActiveFilter('All')}>
              View All Notifications
            </Button>
          )}
        </div>
      ) : (
        <div className="notifications-list">
          {filteredNotifications.map((n) => {
            const notifId = n._id || n.id;
            const isClickable = Boolean(n.relatedTask || n.relatedRequest);
            const { symbol, chipClass } = getNotificationIcon(n.type);

            return (
              <div
                key={notifId}
                className={`notification-card ${n.isRead ? 'read' : 'unread'} ${isClickable ? 'is-clickable' : ''}`}
                onClick={() => handleNotificationClick(n)}
                role={isClickable ? 'button' : undefined}
                tabIndex={isClickable ? 0 : undefined}
                onKeyDown={(e) => {
                  if (isClickable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleNotificationClick(n);
                  }
                }}
              >
                {!n.isRead && <span className="notif-live-dot" title="Unread notification" />}

                <div className={`notif-type-icon-chip ${chipClass}`} aria-hidden="true">
                  {symbol}
                </div>

                <div className="notif-main-content">
                  {(n.type === 'START_OTP_REQUESTED' || n.type === 'COMPLETION_OTP_REQUESTED') && (
                    <span
                      style={{
                        display: 'inline-block',
                        fontSize: '11px',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.05em',
                        padding: '3px 10px',
                        borderRadius: '999px',
                        marginBottom: '6px',
                        background: n.type === 'START_OTP_REQUESTED' ? '#E6F4EF' : '#FEF3C7',
                        color: n.type === 'START_OTP_REQUESTED' ? '#0A413D' : '#92400E',
                      }}
                    >
                      {n.type === 'START_OTP_REQUESTED' ? 'Work Start Verification' : 'Work Completion Verification'}
                    </span>
                  )}
                  <p className="notif-message-text">{n.message}</p>

                  {n.otpCode && (
                    <div
                      style={{
                        margin: '8px 0',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        background: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '12px',
                        fontFamily: 'var(--font-primary)',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <span style={{ fontSize: '12px', color: '#065F46', fontWeight: 600 }}>
                        {n.otpStage === 'completion' ? 'Completion OTP:' : 'Start OTP:'}
                      </span>
                      <strong style={{ fontSize: '20px', letterSpacing: '4px', color: '#064E3B' }}>
                        {n.otpCode}
                      </strong>
                    </div>
                  )}
                  {!n.otpCode && n.otpExpiredOrUsed && (
                    <p style={{ fontSize: '12px', color: 'var(--ink-soft)', margin: '4px 0 8px' }}>
                      This verification code has expired or was already used.
                    </p>
                  )}

                  {n.relatedTask && (
                    <span className="notif-related-task-tag">
                      <AppIcon name="pin" size={11} />
                      <span>Task: {typeof n.relatedTask === 'object' ? n.relatedTask.title : 'View Task'}</span>
                    </span>
                  )}

                  <div className="notif-timestamp-row">
                    {new Date(n.createdAt).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}{' '}
                    at{' '}
                    {new Date(n.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </div>
                </div>

                <div className="notif-item-actions">
                  {!n.isRead && (
                    <button
                      type="button"
                      className="notif-action-icon-btn"
                      onClick={(e) => handleMarkAsRead(notifId, e)}
                      title="Mark as read"
                      aria-label="Mark as read"
                    >
                      <AppIcon name="check" size={13} />
                    </button>
                  )}

                  <button
                    type="button"
                    className="notif-action-icon-btn delete"
                    onClick={(e) => handleDelete(notifId, e)}
                    title="Delete notification"
                    aria-label="Delete notification"
                  >
                    <AppIcon name="trash" size={13} />
                  </button>

                  {isClickable && (
                    <span className="notif-navigate-arrow" aria-hidden="true">
                      &rarr;
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal for Clear All */}
      {showClearConfirm && (
        <div className="photo-lightbox-backdrop" onClick={() => setShowClearConfirm(false)}>
          <Card
            className="confirmation-dialog-modal"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '440px',
              width: '90%',
              padding: '24px',
              boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
              borderRadius: '12px',
              animation: 'fadeIn 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '14px' }}>
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '50%',
                  background: 'rgba(217, 83, 79, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--coral)',
                }}
              >
                <AppIcon name="warning" size={18} />
              </div>
              <h3 style={{ margin: 0, fontSize: '18px' }}>Clear All Notifications?</h3>
            </div>
            <p style={{ fontSize: '14px', color: 'var(--ink-soft)', lineHeight: '1.5', margin: '0 0 16px' }}>
              Are you sure you want to delete all notifications? This action cannot be undone.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
              <Button variant="outline" size="sm" onClick={() => setShowClearConfirm(false)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleClearAll}>
                Yes, Clear All
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
