import crypto from 'crypto'; 
import User from '../models/User.js'; 
import sendEmail from './sendEmail.js';

export const OTP_TTL_MS = 10 * 60 * 1000;      // a code is valid for 10 minutes export
const RESEND_COOLDOWN_MS = 60 * 1000;           // one new code per minute export const
export const ACCOUNT_OTP_RESEND_COOLDOWN_MS = 5 * 60 * 1000;
export const MAX_ATTEMPTS = 5;                  // wrong guesses before the code is burned 
const hashOtp = (otp) => 
    crypto.createHash('sha256').update(String(otp)).digest('hex');

// True when enough time has passed since the last code was issued.
export const canResend = (user, cooldownMs = RESEND_COOLDOWN_MS) => {   
    if (!user.otpExpiry) 
        return true;   
    const issuedAt = new Date(user.otpExpiry).getTime() - OTP_TTL_MS;   
    return Date.now() - issuedAt >= cooldownMs; 
};

const COPY = {   
    verify: {     
        subject: 'Verify your Hire-Helper email',     
        lead: 'Use this code to verify your email address',   
    },   
    reset: {     
        subject: 'Reset your Hire-Helper password',     
        lead: 'Use this code to reset your password',   
    },
};

//Creates a 6-digit code, stores only its hash, and emails the plain code. 
export const issueOtp = async (user, purpose = 'verify') => {   
    const otp = String(crypto.randomInt(100000, 1000000));   
    await User.updateOne(     { _id: user._id },
    { 
        $set: {
            otp: hashOtp(otp), 
            otpExpiry: new Date(Date.now() + OTP_TTL_MS), 
            otpAttempts: 0 } 
        });
  const { subject, lead } = COPY[purpose] || COPY.verify;   
  await sendEmail({     
    to: user.email,     
    subject,     
    text: `${lead}: ${otp}\n\nIt expires in 10 minutes. If you didn't request this, you can ignore this email.`,     
    html: `<p>${lead}:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${otp}</p><p>It expires in 10 minutes. If you didn't request this, you can ignore this email.</p>`,
   });
};

//Checks an emailed code. Returns { user } on success or { error } on failure.
// Wrong guesses are counted, and the code stops working after MAX_ATTEMPTS. 

export const checkOtp = async (email, otp) => {   
    const user = await User.findOne({ 
        email: String(email).trim().toLowerCase() }).select('+otp +otpAttempts'
        );
    if (!user || !user.otp || !user.otpExpiry) {     
        return { error: 'Invalid or expired code.' };   
    }  
    if (user.otpExpiry.getTime() < Date.now()) {     
        return { error: 'This code has expired. Request a new one.' };   
    }   
    if ((user.otpAttempts || 0) >= MAX_ATTEMPTS) {     
        return { error: 'Too many incorrect attempts. Request a new code.' };   
    }
   const given = Buffer.from(hashOtp(String(otp).trim()));   
   const stored = Buffer.from(user.otp);   
   if (given.length !== stored.length || !crypto.timingSafeEqual(given, stored)) {     
    await User.updateOne({ _id: user._id }, { $inc: { otpAttempts: 1 } });     
    return { error: 'Incorrect code. Check it and try again.' };   
}   
return { user }; 
};



