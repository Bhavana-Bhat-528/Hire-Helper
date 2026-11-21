import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * ProtectedRoute — blocks unauthenticated users and enforces role-based access.
 *
 * Props:
 *   allowedRole  — 'business' | 'jobseeker' | undefined (any authenticated)
 *   redirectTo   — fallback path when access is denied (default: '/')
 *
 * Behaviour:
 *   - While auth is loading, render nothing to avoid a flash redirect.
 *   - If the user is not authenticated, redirect to redirectTo.
 *   - If allowedRole is set and the user's role doesn't match, redirect to
 *     their role-appropriate home instead of the requested page.
 */
export default function ProtectedRoute({ allowedRole, redirectTo = '/login' }) {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  // Wait for session to resolve before making routing decisions
  if (isLoading) {
    return (
      <div className="route-loading" aria-live="polite" aria-label="Loading session">
        <div className="route-loading-spinner" />
      </div>
    );
  }

  // Not authenticated — send to redirect target
  if (!user) {
    return <Navigate to={redirectTo} replace state={{ from: location }} />;
  }

  // Authenticated but wrong role — send to own portal home
  if (allowedRole && user.role !== allowedRole) {
    const homes = { jobseeker: '/worker/dashboard', admin: '/admin/dashboard' };
    const home = homes[user.role] || '/user/feed';
    return <Navigate to={home} replace />;
  }

  return <Outlet />;
}
