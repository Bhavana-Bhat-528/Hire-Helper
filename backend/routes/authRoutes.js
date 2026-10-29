import express from "express"; 

import { signup,signin,logout} from "../controllers/authController.js";
import {   
    verifyEmail,   
    resendVerification,   
    forgotPassword,   
    resetPassword, } from "../controllers/otpController.js"; 
import { authLimiter, otpLimiter } from "../middleware/rateLimit.js";

const router = express.Router();

//SIGN_UP
router.post("/signup",authLimiter,signup);

//SIGN_IN
router.post("/signin",authLimiter,signin);

//LOGOUT
router.post("/logout",logout);

//EMAIL VERIFICATION
router.post("/verify-email", otpLimiter, verifyEmail); 
router.post("/resend-verification", otpLimiter, resendVerification); 

//FORGOT / RESET PASSWORD (OTP) 
router.post("/forgot-password", otpLimiter, forgotPassword); 
router.post("/reset-password", otpLimiter, resetPassword);

export default router;
