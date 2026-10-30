import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api.js';
import AuthCard from '../components/auth/AuthCard.jsx';

export default function ForgotPassword() {
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const handleSubmit = async (event) => {
        event.preventDefault(); setError('');
        setSubmitting(true);

        try {
            const trimmed = email.trim();
            await api.post('/auth/forgot-password', { email: trimmed });
            navigate('/reset-password', {
                state: {
                    email: trimmed,
                    notice: `If an account exists for ${trimmed}, we sent a 6-digit code.`,
                },
            });
        } catch (requestError) {
            setError(requestError.message || 'Unable to send the code. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    return (<AuthCard title="Forgot your password?" intro="Enter your email and we'll send you a code to reset it."     >
        <form className="login-form" onSubmit={handleSubmit}>
            <label className="login-field">
                <span>Email</span>
                <input type="email"
                    autoComplete="email"
                    required
                    autoFocus value={email}
                    onChange={(event) => setEmail(event.target.value)} />
            </label>
            
            {error && <p className="login-error" role="alert">{error}</p>}
            <button className="login-submit" type="submit" disabled={submitting}>
                {submitting ? 'Sending code…' : 'Send reset code'}
            </button>
        </form>
        <div className="auth-links">
            <Link to="/login">Back to sign in</Link>
            <Link to="/signup">Create an account</Link>
        </div>
    </AuthCard>
    );
}

