import { useState, useEffect, useRef, useCallback } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import "./WorkerLayout.css";
import Avatar from "../common/Avatar/Avatar.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import api from "../../utils/api.js";

const NAV_ITEMS = [
  {
    label: "Dashboard",
    to: "/worker/dashboard",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
    ready: true,
  },
  {
    label: "Explore Jobs",
    to: "/worker/jobs",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
    ready: true,
  },
  {
    label: "Incoming Requests",
    to: "/worker/requests",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
    ready: true,
  },
  {
    label: "My Schedule",
    to: "/worker/schedule",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
    ready: true,
  },
  {
    label: "My Profile",
    to: "/worker/profile",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
        <circle cx="12" cy="7" r="4" />
      </svg>
    ),
    ready: true,
  },
  {
    label: "Notifications",
    to: "/worker/notifications",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
        <path d="M13.73 21a2 2 0 0 1-3.46 0" />
      </svg>
    ),
    ready: true,
  },
  {
    label: "Settings",
    to: "/worker/settings",
    icon: (
      <svg
        className="icn"
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
    ready: true,
  },
];

const PAGE_TITLES = {
  "/worker/dashboard": "Dashboard",
  "/worker/jobs": "Explore Jobs",
  "/worker/requests": "Incoming Requests",
  "/worker/schedule": "My Schedule",
  "/worker/profile": "My Profile",
  "/worker/notifications": "Notifications",
  "/worker/settings": "Settings",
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
    ? user.name
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "W";
  const isAvailable = user?.workerProfile?.isAvailable !== false;

  const pageTitle = (() => {
    if (PAGE_TITLES[location.pathname]) return PAGE_TITLES[location.pathname];
    if (/^\/worker\/jobs\/.+/.test(location.pathname)) return "Job Details";
    return "Worker Portal";
  })();

  // Load notifications
  const loadNotifs = useCallback(async () => {
    try {
      const data = await api.get("/notifications");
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
      return () => {
        clearInterval(id);
      };
    }
  }, [user, loadNotifs]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleOutside(e) {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useEffect(() => {
    const handleSync = () => {
      loadNotifs();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadNotifs();
      }
    };

    window.addEventListener("hire-helper:sync", handleSync);
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      window.removeEventListener("hire-helper:sync", handleSync);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [loadNotifs]);

  const handleMarkAllRead = async () => {
    try {
      await api.patch("/notifications/read-all", {});
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // silent
    }
  };

  const closeSidebar = () => setMobileOpen(false);
  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  return (
    <div className="worker-app-container">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="worker-sidebar-backdrop"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* ── Sidebar ── */}
      <aside
        className={`worker-sidebar${mobileOpen ? " open" : ""}`}
        aria-label="Worker navigation"
      >
        {/* Brand */}
        <div className="worker-brand-section">
          <div className="worker-brand-logo" aria-hidden="true">
            H
          </div>
          <div className="worker-brand-text">
            <h1>Hire-Helper</h1>
            <p>Worker Portal</p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="worker-nav-section" aria-label="Main navigation">
          <div className="worker-nav-group-title">Main Menu</div>
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `worker-nav-item${isActive ? " active" : ""}${!item.ready ? " disabled" : ""}`
              }
              onClick={closeSidebar}
              aria-label={
                item.ready ? item.label : `${item.label} (coming soon)`
              }
              // Prevent navigation for unready items (href still exists for valid URL)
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
              <span>{item.label}</span>
              {item.label === "Notifications" && unreadCount > 0 && (
                <span
                  className="worker-nav-badge"
                  aria-label={`${unreadCount} unread`}
                >
                  {unreadCount}
                </span>
              )}
              {!item.ready && (
                <span className="worker-nav-soon-tag" aria-label="Coming soon">
                  Soon
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer — worker identity */}
        <div className="worker-sidebar-footer">
          <div className="worker-user-badge">
            <Avatar initials={initials} src={user?.avatarUrl} size={36} />
            <div className="worker-user-info">
              <div className="worker-user-name">{user?.name || "Worker"}</div>
              <div className="worker-user-role">Skilled Worker</div>
            </div>
            <div
              className={`worker-availability-dot${isAvailable ? "" : " unavailable"}`}
              title={isAvailable ? "Available" : "Unavailable"}
              aria-label={`Status: ${isAvailable ? "Available" : "Unavailable"}`}
            />
          </div>
          <button
            className="worker-signout-btn"
            type="button"
            onClick={handleLogout}
          >
            Sign out
          </button>
        </div>
      </aside>

      {/* ── Main ── */}
      <div className="worker-main">
        {/* Top Header */}
        <header className="worker-header">
          <div className="worker-header-left">
            <button
              className="worker-menu-toggle"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
            >
              ☰
            </button>
            <h2 className="worker-header-title">{pageTitle}</h2>
          </div>

          <div className="worker-header-right">
            {/* Availability status pill */}
            <div
              className={`worker-status-pill${isAvailable ? "" : " unavailable"}`}
              aria-label={`Availability status: ${isAvailable ? "Available" : "Unavailable"}`}
            >
              <div className="worker-status-dot" aria-hidden="true" />
              {isAvailable ? "Available" : "Unavailable"}
            </div>

            {/* Notification bell */}
            <div style={{ position: "relative" }} ref={notifRef}>
              <button
                className="worker-notif-btn"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={`Notifications${unreadCount > 0 ? ` — ${unreadCount} unread` : ""}`}
                aria-expanded={notifOpen}
              >
                <svg
                  className="icn"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                  <path d="M13.73 21a2 2 0 0 1-3.46 0" />
                </svg>
                {unreadCount > 0 && (
                  <span className="worker-notif-badge" aria-hidden="true">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div
                  className="worker-notif-dropdown"
                  role="region"
                  aria-label="Notifications"
                >
                  <h4>
                    <span>Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        className="worker-mark-read-btn"
                        onClick={handleMarkAllRead}
                      >
                        Mark all read
                      </button>
                    )}
                  </h4>
                  {notifications.length === 0 ? (
                    <p
                      style={{
                        fontSize: "13px",
                        color: "var(--ink-soft)",
                        margin: "16px 0",
                        textAlign: "center",
                      }}
                    >
                      No notifications yet.
                    </p>
                  ) : (
                    <>
                      {notifications.slice(0, 5).map((n) => (
                        <div
                          key={n._id || n.id}
                          className={`worker-notif-item${n.isRead ? " read" : " unread"}`}
                          onClick={async () => {
                            if (!n.isRead && (n._id || n.id)) {
                              try {
                                await api.patch(
                                  `/notifications/${n._id || n.id}/read`,
                                  {},
                                );
                                setNotifications((prev) =>
                                  prev.map((item) =>
                                    (item._id || item.id) === (n._id || n.id)
                                      ? { ...item, isRead: true }
                                      : item,
                                  ),
                                );
                                setUnreadCount((c) => Math.max(0, c - 1));
                              } catch {
                                // quiet
                              }
                            }
                            if (n.relatedRequest) {
                              navigate("/worker/requests");
                            } else if (n.relatedTask) {
                              const relId =
                                typeof n.relatedTask === "object"
                                  ? n.relatedTask._id || n.relatedTask.id
                                  : n.relatedTask;
                              navigate(`/worker/jobs/${relId}`);
                            } else {
                              navigate("/worker/notifications");
                            }
                            setNotifOpen(false);
                          }}
                          style={{ cursor: "pointer" }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "8px",
                            }}
                          >
                            {!n.isRead && (
                              <span
                                className="worker-notif-dot"
                                aria-hidden="true"
                              />
                            )}
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: n.isRead ? 400 : 600 }}>
                                {n.message}
                              </div>
                              <div className="worker-notif-date">
                                {new Date(n.createdAt).toLocaleDateString()} at{" "}
                                {new Date(n.createdAt).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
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
                            navigate("/worker/notifications");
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

            {/* Avatar */}
            <button
              className="worker-avatar-btn"
              onClick={() => navigate("/worker/profile")}
              aria-label="View profile"
            >
              <Avatar initials={initials} src={user?.avatarUrl} size={36} />
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="worker-page-viewport">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
