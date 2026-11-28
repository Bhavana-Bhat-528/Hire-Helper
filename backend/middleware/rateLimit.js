import rateLimit from 'express-rate-limit';

const limiter = (max) =>   rateLimit({     
    windowMs: 15 * 60 * 1000,     
    max,     
    standardHeaders: true,     
    legacyHeaders: false,     
    message: { 
        message: 'Too many attempts. Please try again in a few minutes.' },   
    });

export const authLimiter = limiter(30); // signup, signin
export const otpLimiter = limiter(15);  // verify, resend, forgot, reset
export const jobOtpLimiter = limiter(60); // job start/completion OTP verification & email retry
