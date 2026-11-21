import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import './NotFound.css';

export default function NotFound() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleGoHome = () => {
    if (user?.role === 'jobseeker') {
      navigate('/worker/dashboard');
        } else if (user?.role === 'admin') {
      navigate('/admin/dashboard');
    } else if (user?.role === 'business') {
      navigate('/user/feed');
    } else {
      navigate('/');
    }
  };

  return (
    <div className="not-found">
      <div className="not-found-code" aria-hidden="true">404</div>
      <h1 className="not-found-title">Page Not Found</h1>
      <p className="not-found-sub">
        The page you were looking for doesn&apos;t exist or has been moved.
      </p>
      <button className="not-found-btn" onClick={handleGoHome}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          <polyline points="9 22 9 12 15 12 15 22" />
        </svg>
        Go to Dashboard
      </button>
    </div>
  );
}
