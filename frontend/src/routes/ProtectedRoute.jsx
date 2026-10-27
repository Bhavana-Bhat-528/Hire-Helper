import { Navigate, Outlet } from 'react-router-dom';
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
export default function ProtectedRoute({ allowedRole, redirectTo = '/' }) {
  const { user, isLoading } = useAuth();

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
    return <Navigate to={redirectTo} replace />;
  }

  // Authenticated but wrong role — send to own portal home
  if (allowedRole && user.role !== allowedRole) {
    const home = user.role === 'jobseeker' ? '/worker/dashboard' : '/user/feed';
    return <Navigate to={home} replace />;
  }

  return <Outlet />;
}
