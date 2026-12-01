import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { canResend, checkOtp, issueOtp, ACCOUNT_OTP_RESEND_COOLDOWN_MS } from '../utils/otp.js';

const isText = (v) => typeof v === 'string' && v.trim().length > 0;
const findByEmail = (email) => User.findOne({
    email: email.trim().toLowerCase()
});

export const verifyEmail = async (req, res) => {
    try {
        const { email, otp } = req.body;
        if (!isText(email) || !isText(String(otp ?? ''))) {
            return res.status(400).json({
                message: 'Email and code are required.'
            });
        }
        const { user, error } = await checkOtp(email, otp);
        if (error)
            return res.status(400).json({ message: error });
        await User.updateOne(
            { _id: user._id },
            {
                $set:
                {
                    isVerified: true,
                    otp: null,
                    otpExpiry: null,
                    otpAttempts: 0
                }
            }
        );
        // Verified users are signed in right away.     
        const token = jwt.sign({ id: user._id },
            process.env.JWT_SECRET, {
            expiresIn: process.env.JWT_EXPIRES_IN || '1d',
        });
        const fresh = await User.findById(user._id);
        return res.json({
            message: 'Email verified.',
            token,
            user: fresh
        });
    } catch (error) {
        console.error('Verify email error:', error);
        return res.status(500).json({ message: 'Server error while verifying email.' });
    }
};

//Resend the otp
export const resendVerification = async (req, res) => {
    try {
        const { email } = req.body;
        if (!isText(email))
            return res.status(400).json({
                message: 'Email is required.'
            });
        const user = await findByEmail(email);
        if (user && !user.isVerified && canResend(user, ACCOUNT_OTP_RESEND_COOLDOWN_MS)) {
            await issueOtp(user, 'verify');
        }
        return res.json({
            message: 'If this account needs verification, a new code has been sent.'
        });
    } catch (error) {
        console.error('Resend verification error:', error);
        return res.status(500).json({
            message: 'Server error while sending the code.'
        });
    }
};

//Forgot password
export const forgotPassword = async (req, res) => {
    try {
        const { email } = req.body;
        if (!isText(email)) return res.status(400).json({
            message: 'Email is required.'
        });
        const user = await findByEmail(email);
        if (user && canResend(user, ACCOUNT_OTP_RESEND_COOLDOWN_MS)) {
            await issueOtp(user, 'reset');
        }
        return res.json({
            message: 'If an account exists for that email, a reset code has been sent.'
        });
    } catch (error) {
        console.error('Forgot password error:', error);
        return res.status(500).json({
            message: 'Server error while sending the reset code.'
        });
    }
};

//Reset Password
export const resetPassword = async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;
        if (!isText(email) || !isText(String(otp ?? '')) || !isText(newPassword)) {
            return res.status(400).json({ message: 'Email, code and new password are required.' });
        }
        if (newPassword.length < 8) {
            return res.status(400).json({ message: 'Password must contain at least 8 characters.' });
        }
        const { user, error } = await checkOtp(email, otp);
        if (error)
            return res.status(400).json({
                message: error
            });
        const passwordHash = await bcrypt.hash(newPassword, 12);     // A reset code proves access to the inbox, so the email counts as verified too.
        await User.updateOne(
            { _id: user._id },
            {
                $set: {
                    passwordHash,
                    isVerified: true,
                    otp: null,
                    otpExpiry: null,
                    otpAttempts: 0
                }
            }
        );
        return res.json({ message: 'Password updated. You can now sign in.' });
    } catch (error) {
        console.error('Reset password error:', error);
        return res.status(500).json({ message: 'Server error while resetting password.' });
    }
};






