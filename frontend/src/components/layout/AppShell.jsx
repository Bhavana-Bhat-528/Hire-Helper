import { useState, useEffect, useRef } from 'react';
import './AppShell.css';
import AppIcon from '../common/AppIcon.jsx';
import Avatar from '../common/Avatar/Avatar.jsx';
import Button from '../common/Button/Button.jsx';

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
  const [signOutModalOpen, setSignOutModalOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const signOutBtnRef = useRef(null);
  const cancelBtnRef = useRef(null);

  const initials = user?.name
    ? user.name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2)
    : 'H';

  const closeSidebar = () => onMobileOpenChange?.(false);

  const handleOpenSignOutModal = () => {
    setSignOutModalOpen(true);
  };

  const handleCancelSignOut = () => {
    if (isSigningOut) return;
    setSignOutModalOpen(false);
    // Restore focus to the sign-out trigger button
    requestAnimationFrame(() => {
      signOutBtnRef.current?.focus();
    });
  };

  const handleConfirmSignOut = async () => {
    if (isSigningOut) return;
    try {
      setIsSigningOut(true);
      await onLogout?.();
    } finally {
      setIsSigningOut(false);
      setSignOutModalOpen(false);
    }
  };

  // Manage Escape key & background scroll lock when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onMobileOpenChange?.(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileOpen, onMobileOpenChange]);

  // Manage Escape key, background scroll lock, and initial focus when modal opens
  useEffect(() => {
    if (!signOutModalOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Focus Cancel button by default for safe keyboard accessibility
    requestAnimationFrame(() => {
      cancelBtnRef.current?.focus();
    });

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSigningOut) {
        event.preventDefault();
        setSignOutModalOpen(false);
        requestAnimationFrame(() => {
          signOutBtnRef.current?.focus();
        });
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [signOutModalOpen, isSigningOut]);

  return (
    <div className="app-shell-container">
      {mobileOpen && (
        <div
          className="app-shell-backdrop"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Standardized Fixed 240px Sidebar */}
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
          <button
            type="button"
            className="app-shell-drawer-close"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          >
            <AppIcon name="close" size={18} />
          </button>
        </div>

        <nav
          className="app-shell-nav"
          aria-label="Main navigation"
          onClick={(e) => {
            if (mobileOpen && e.target.closest('a, button')) {
              closeSidebar();
            }
          }}
        >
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
            ref={signOutBtnRef}
            className="app-shell-signout-btn"
            type="button"
            onClick={handleOpenSignOutModal}
          >
            <AppIcon name="logout" size={15} />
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
              <AppIcon name="menu" size={18} />
            </button>
            <h2 className="app-shell-topbar-title">{pageTitle}</h2>
          </div>

          <div className="app-shell-topbar-right">{topbarRight}</div>
        </header>

        <main className="app-shell-viewport">{children}</main>
      </div>

      {extra}

      {/* Custom Sign-Out Confirmation Modal */}
      {signOutModalOpen && (
        <div
          className="signout-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              handleCancelSignOut();
            }
          }}
        >
          <div
            className="signout-modal-card"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="signout-modal-title"
            aria-describedby="signout-modal-desc"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="signout-modal-header">
              <div className="signout-modal-icon-wrap" aria-hidden="true">
                <AppIcon name="logout" size={18} />
              </div>
              <div>
                <h3 id="signout-modal-title" className="signout-modal-title">
                  Sign out?
                </h3>
                <p id="signout-modal-desc" className="signout-modal-desc">
                  Are you sure you want to sign out of your Hire-Helper account?
                </p>
              </div>
            </div>

            <div className="signout-modal-actions">
              <Button
                ref={cancelBtnRef}
                type="button"
                variant="outline"
                size="sm"
                disabled={isSigningOut}
                onClick={handleCancelSignOut}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                disabled={isSigningOut}
                onClick={handleConfirmSignOut}
              >
                {isSigningOut ? 'Signing out...' : 'Yes, sign out'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
