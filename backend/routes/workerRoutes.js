import express from "express";
import {
  getWorkerDashboard,
  getPublicJobs,
  getJobById,
  applyForJob,
  getMyApplications,
  getIncomingRequests,
  getIncomingRequestById,
  respondToIncomingRequest,
} from "../controllers/workerController.js";
import {
  requestStartOtp,
  verifyStartOtp,
  requestCompletionOtp,
  verifyCompletionOtp,
  retryOtpEmail,
} from "../controllers/jobVerificationController.js";
import { protect } from "../middleware/auth.js";
import { jobOtpLimiter } from "../middleware/rateLimit.js";
import { uploadProfileImage } from "../middleware/profileImageUpload.js";
import {
  addWorkerPortfolioImage,
  getMyWorkerProfile,
  getMyWorkerReviews,
  getWorkerSettings,
  removeWorkerAvatar,
  removeWorkerPortfolioImage,
  updateMyWorkerProfile,
  updateWorkerSettings,
  uploadWorkerAvatar,
} from "../controllers/workerProfileController.js";
import {
  getWorkerAvailability,
  getWorkerSchedule,
  setWorkerAppointmentTime,
  updateWorkerAvailability,
} from "../controllers/workerScheduleController.js";

const router = express.Router();

/**
 * All worker routes require a valid JWT token verified by the `protect` middleware.
 * Role authorization (jobseeker only) is enforced inside each controller via requireWorker().
 */
router.use(protect);

// Authenticated worker profile
router.get("/profile", getMyWorkerProfile);
router.patch("/profile", updateMyWorkerProfile);
router.get("/reviews", getMyWorkerReviews);
router.get("/settings", getWorkerSettings);
router.patch("/settings", updateWorkerSettings);
router.post("/profile/avatar", uploadProfileImage, uploadWorkerAvatar);
router.delete("/profile/avatar", removeWorkerAvatar);
router.post("/profile/portfolio", uploadProfileImage, addWorkerPortfolioImage);
router.delete("/profile/portfolio/:imageId", removeWorkerPortfolioImage);

// Dashboard
router.get("/dashboard", getWorkerDashboard);
router.get("/schedule", getWorkerSchedule);
router.get("/availability", getWorkerAvailability);
router.patch("/availability", updateWorkerAvailability);
router.patch("/schedule/jobs/:taskId", setWorkerAppointmentTime);

// Job feed & detail
router.get("/jobs", getPublicJobs);
router.get("/jobs/:taskId", getJobById);
router.post("/jobs/:taskId/apply", applyForJob);

// Two-stage OTP job verification
router.post("/jobs/:taskId/start-otp/request", jobOtpLimiter, requestStartOtp);
router.post("/jobs/:taskId/start-otp/verify", jobOtpLimiter, verifyStartOtp);
router.post(
  "/jobs/:taskId/completion-otp/request",
  jobOtpLimiter,
  requestCompletionOtp,
);
router.post(
  "/jobs/:taskId/completion-otp/verify",
  jobOtpLimiter,
  verifyCompletionOtp,
);
router.post("/jobs/:taskId/otp/retry-email", jobOtpLimiter, retryOtpEmail);

// My applications
router.get("/applications", getMyApplications);

// Requester-sent invitations for the authenticated worker
router.get("/requests", getIncomingRequests);
router.get("/requests/:requestId", getIncomingRequestById);
router.patch("/requests/:requestId/respond", respondToIncomingRequest);

export default router;
