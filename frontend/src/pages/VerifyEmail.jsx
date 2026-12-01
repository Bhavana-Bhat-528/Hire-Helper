import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api, { setStoredAuth } from '../utils/api.js';
import AuthCard from '../components/auth/AuthCard.jsx';

const homeForRole = (role) => (role === 'jobseeker' ? '/worker/dashboard' : '/user/feed');
const formatWait = (seconds) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;

export default function VerifyEmail() {
    const { state } = useLocation();
    const navigate = useNavigate();
    const { refreshUser } = useAuth();
    const [email, setEmail] = useState(state?.email || '');
    const [code, setCode] = useState('');
    const [notice, setNotice] = useState(state?.notice || '');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [wait, setWait] = useState(300);

    useEffect(() => {
        if (wait <= 0)
            return undefined;
        const timer = setTimeout(() => setWait((w) => w - 1), 1000);
        return () => clearTimeout(timer);
    }, [wait]);
    const handleSubmit = async (event) => {
        event.preventDefault(); setError(''); setSubmitting(true);
        try {
            const data = await api.post('/auth/verify-email', {
                email: email.trim(),
                otp: code
            });

            // Verified users are signed in straight away.
            setStoredAuth(data.user, data.token);
            const signedIn = await refreshUser();
            navigate(signedIn ? homeForRole(signedIn.role) : '/login', { replace: true });
        } catch (verifyError) {
            setError(verifyError.message || 'Unable to verify the code. Please try again.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleResend = async () => {
        setError('');
        if (!email.trim()) return setError('Enter your email first.');
        try {
            await api.post('/auth/resend-verification', {
                email: email.trim()
            });
            setNotice('A new code is on its way.');
            setWait(300);
        } catch (resendError) { setError(resendError.message || 'Unable to send a new code.'); }
    };
    return (<AuthCard title="Check your email" intro="Enter the 6-digit code to verify your account.">
        {notice && <p className="auth-notice" role="status">{notice}</p>}

        <form className="login-form" onSubmit={handleSubmit}>
            {!state?.email && (
                <label className="login-field">
                    <span>Email</span>
                    <input type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)} />
                </label>
            )}

            <label className="login-field">
                <span>Verification code</span>
                <input className="otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    autoFocus value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
            </label>

            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="login-submit" type="submit" disabled={submitting || code.length !== 6}>
                {submitting ? 'Verifying…' : 'Verify email'}
            </button>

        </form>
        <div className="auth-links">
            <button type="button" className="auth-link-btn" onClick={handleResend} disabled={wait > 0}>
                {wait > 0 ? `Send a new code in ${formatWait(wait)}` : 'Send a new code'}
            </button>
            <Link to="/login">Back to sign in</Link>
        </div>
    </AuthCard>
    );
}
