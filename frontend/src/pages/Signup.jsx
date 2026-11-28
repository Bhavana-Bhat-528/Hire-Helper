import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import api from '../utils/api.js';
import AuthCard, { PasswordInput } from '../components/auth/AuthCard.jsx';

const PHONE_RE = /^\+?[1-9]\d{7,14}$/;
const homeForRole = (role) => {
    if (role === 'admin') return '/admin/dashboard';
    return role === 'jobseeker' ? '/worker/dashboard' : '/user/feed';
};
const ROLES = [
    {
        value: 'business',
        title: 'Get things done',
        hint: 'Post requests and hire providers'
    },
    {
        value: 'jobseeker',
        title: 'Offer my services',
        hint: 'Find jobs and get hired'
    },];

export default function Signup() {
    const { user, isLoading } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const searchRole = new URLSearchParams(location.search).get('role') || location.state?.role;
    const initialRole = ['business', 'jobseeker'].includes(searchRole) ? searchRole : 'business';
    const [form, setForm] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        confirm: '',
        role: initialRole,
    });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    if (!isLoading && user) {
        return <Navigate to={homeForRole(user.role)} replace />;
    }
    const update = (key) => (event) => setForm((f) => ({ ...f, [key]: event.target.value }));
    const handleSubmit = async (event) => {
        event.preventDefault();
        setError('');
        const phone = form.phone.trim();
        if (phone && !PHONE_RE.test(phone)) {
            return setError('Enter the phone number with country code, for example +919876543210.');
        }
        if (form.password.length < 8) {
            return setError('Password must be at least 8 characters.');
        }
        if (form.password !== form.confirm) {
            return setError('The two passwords do not match.');
        }
        setSubmitting(true);
        try {
            const email = form.email.trim();
            await api.post('/auth/signup', {
                name: form.name.trim(),
                email,
                phone: phone || undefined,
                password: form.password,
                role: form.role,
            });
            navigate('/verify-email', {
                state: { email, notice: `We sent a 6-digit code to ${email}.` },
            });
        } catch (signupError) {
            setError(signupError.message || 'Unable to create your account. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };
    return (
        <AuthCard
            title="Create your account"
            intro="It takes a minute. We'll email you a code to confirm your address.">
            <form className="login-form" onSubmit={handleSubmit}>
                <fieldset className="role-choice">
                    <legend>I want to</legend>
                    {ROLES.map((r) => (
                        <label key={r.value} className={form.role === r.value ? 'is-selected' : ''}>
                            <input
                                type="radio"
                                name="role"
                                value={r.value}
                                checked={form.role === r.value}
                                onChange={update('role')}
                            />
                            <strong>{r.title}</strong>
                            <span>{r.hint}</span>
                        </label>
                    ))}
                </fieldset>

                <label className="login-field">
                    <span>Full name</span>
                    <input type="text" autoComplete="name" required value={form.name} onChange={update('name')} />
                </label>

                <label className="login-field">
                    <span>Email</span>
                    <input type="email" autoComplete="email" required value={form.email}
                        onChange={update('email')} />
                </label>

                <label className="login-field">
                    <span>Phone (optional)</span>
                    <input
                        type="tel"
                        autoComplete="tel"
                        placeholder="+919876543210"
                        value={form.phone}
                        onChange={update('phone')}
                    />
                </label>

                <label className="login-field">
                    <span>Password</span>
                    <PasswordInput
                        autoComplete="new-password"
                        minLength={8}
                        required
                        value={form.password}
                        onChange={update('password')}
                    />
                    <span className="login-field-hint">At least 8 characters.</span>
                </label>

                <label className="login-field">
                    <span>Confirm password</span>
                    <input
                        type="password"
                        autoComplete="new-password"
                        required
                        value={form.confirm}
                        onChange={update('confirm')}
                    />
                </label>

                {error && <p className="login-error" role="alert">{error}</p>}
                <button className="login-submit" type="submit" disabled={submitting || isLoading}>
                    {submitting ? 'Creating account…' : 'Create account'}
                </button>
            </form>
            <div className="auth-links">
                <span>Already have an account?</span>
                <Link to="/login">Sign in</Link>
            </div>
        </AuthCard>
    );
}



