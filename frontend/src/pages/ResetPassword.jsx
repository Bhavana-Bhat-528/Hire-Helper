import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../utils/api.js';
import AuthCard, { PasswordInput } from '../components/auth/AuthCard.jsx';

const formatWait = (seconds) => `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;

export default function ResetPassword() {

    const { state } = useLocation();
    const navigate = useNavigate();
    const [email, setEmail] = useState(state?.email || '');
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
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
        event.preventDefault();
        setError('');
        if (password.length < 8)
            return setError('Password must be at least 8 characters.');

        if (password !== confirm)
            return setError('The two passwords do not match.');

        setSubmitting(true);
        try {
            await api.post('/auth/reset-password',
                {
                    email: email.trim(),
                    otp: code, newPassword: password,
                });
            navigate('/login', {
                replace: true,
                state: { notice: 'Password updated. Sign in with your new password.' },
            });
        } catch (resetError) {
            setError(resetError.message || 'Unable to reset your password. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };
    const handleResend = async () => {
        setError('');
        if (!email.trim())
            return setError('Enter your email first.');
        try {
            await api.post('/auth/forgot-password', { email: email.trim() });
            setNotice('If that account exists, a new code is on its way.');
            setWait(300);
        } catch (resendError) {
            setError(resendError.message || 'Unable to send a new code.');
        }
    };
    return (<AuthCard title="Set a new password"
        intro="Enter the code from your email and choose a new         
    password.">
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
                <span>Reset code</span>
                <input className="otp-input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    autoFocus value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} />
            </label>

            <label className="login-field">
                <span>New password</span>
                <PasswordInput
                    autoComplete="new-password"
                    minLength={8}
                    required value={password}
                    onChange={(event) => setPassword(event.target.value)} />
                <span className="login-field-hint">At least 8 characters.</span>
            </label>

            <label className="login-field">
                <span>Confirm new password</span>
                <input type="password"
                    autoComplete="new-password"
                    required
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)} />
            </label>

            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="login-submit" type="submit" disabled={submitting || code.length !== 6}>
                {submitting ? 'Updating…' : 'Update password'}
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
