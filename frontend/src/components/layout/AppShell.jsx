import { LogOut, Menu } from 'lucide-react';
import './AppShell.css';
import Avatar from '../common/Avatar/Avatar.jsx';

export default function AppShell({
  portalLabel = 'Portal',
  navGroupTitle = 'Menu',
  navContent,
  user,
  userRoleLabel = 'Member',
  userStatusIndicator = null,
  onLogout,
  pageTitle,
  topbarRight = null,
  mobileOpen,
  onMobileOpenChange,
  sidebarAriaLabel = 'Navigation',
  children,
  extra = null,
}) {
  const initials = user?.name
    ? user.name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'H';

  const closeSidebar = () => onMobileOpenChange?.(false);

  return (
    <div className="app-shell-container">
      {mobileOpen && (
        <div
          className="app-shell-backdrop"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Standardized 240px Sidebar */}
      <aside
        className={`app-shell-sidebar${mobileOpen ? ' open' : ''}`}
        aria-label={sidebarAriaLabel}
      >
        <div className="app-shell-brand">
          <div className="app-shell-brand-logo" aria-hidden="true">H</div>
          <div className="app-shell-brand-text">
            <h1>Hire-Helper</h1>
            <p>{portalLabel}</p>
          </div>
        </div>

        <nav className="app-shell-nav" aria-label="Main navigation">
          <div className="app-shell-nav-group">{navGroupTitle}</div>
          {navContent}
        </nav>

        <div className="app-shell-footer">
          <div className="app-shell-user-badge">
            <Avatar initials={initials} src={user?.avatarUrl} size={34} />
            <div className="app-shell-user-info">
              <div className="app-shell-user-name">{user?.name || 'Loading...'}</div>
              <div className="app-shell-user-role">{userRoleLabel}</div>
            </div>
            {userStatusIndicator}
          </div>
          <button
            className="app-shell-signout-btn"
            type="button"
            onClick={onLogout}
          >
            <LogOut size={15} strokeWidth={1.85} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="app-shell-main">
        {/* Standardized 64px Topbar */}
        <header className="app-shell-topbar">
          <div className="app-shell-topbar-left">
            <button
              type="button"
              className="app-shell-menu-toggle"
              onClick={() => onMobileOpenChange?.(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} strokeWidth={2} />
            </button>
            <h2 className="app-shell-topbar-title">{pageTitle}</h2>
          </div>

          <div className="app-shell-topbar-right">{topbarRight}</div>
        </header>

        <main className="app-shell-viewport">{children}</main>
      </div>

      {extra}
    </div>
  );
}
