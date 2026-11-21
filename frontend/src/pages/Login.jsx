import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import './Login.css';
import '../components/auth/AuthExtras.css';
import AuthCard, { PasswordInput } from '../components/auth/AuthCard.jsx';

function homeForRole(role) {
  if (role === 'admin') return '/admin/dashboard';
  return role === 'jobseeker' ? '/worker/dashboard' : '/user/feed';
}

export default function Login() {
  const { user, isLoading, login } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && user) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const signedInUser = await login({ email: email.trim(), password });
      const requestedPath = location.state?.from;
      const portalPrefix = { jobseeker: '/worker', admin: '/admin' }[signedInUser.role] || '/user';
      const isRolePath = requestedPath?.pathname?.startsWith(portalPrefix);

      navigate(
        isRolePath
          ? `${requestedPath.pathname}${requestedPath.search || ''}${requestedPath.hash || ''}`
          : homeForRole(signedInUser.role),
        { replace: true }
      );
    } catch (loginError) {
      if (loginError.status === 403 && loginError.data?.needsVerification) {         
        navigate('/verify-email', {           
          state: {             
            email: email.trim(),             
            notice: "Your email isn't verified yet. We've sent you a new code.",           
          },         
        });         
        return;       
      }
      setError(loginError.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">
          <div className="login-brand-mark" aria-hidden="true">H</div>
          <div>
            <p className="login-brand-name">Hire-Helper</p>
            <p className="login-brand-tagline">Everyday Services Solved</p>
          </div>
        </div>

        <h1 id="login-title">Welcome back</h1>
        <p className="login-intro">Sign in to continue to your Hire-Helper account.</p>
        
        {location.state?.notice && (
          <p className="auth-notice" role="status">{location.state.notice}</p>
        )}

        <form className="login-form" onSubmit={handleSubmit}>
          <label className="login-field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>

          <label className="login-field">
            <span>Password</span>
            <PasswordInput
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {error && <p className="login-error" role="alert">{error}</p>}

          <button className="login-submit" type="submit" disabled={submitting || isLoading}>
            {submitting ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="auth-links">
          <Link to="/forgot-password">Forgot password?</Link>
          <Link to="/signup">Create an account</Link>
        </div>
      </section>
    </main>
  );
}
