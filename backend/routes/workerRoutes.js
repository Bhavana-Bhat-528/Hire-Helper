import express from 'express';
import {
  getWorkerDashboard,
  getPublicJobs,
  getJobById,
  applyForJob,
  getMyApplications,
  getIncomingRequests,
  getIncomingRequestById,
  respondToIncomingRequest,
} from '../controllers/workerController.js';
import { protect } from '../middleware/auth.js';
import { uploadProfileImage } from '../middleware/profileImageUpload.js';
import {
  addWorkerPortfolioImage,
  getMyWorkerProfile,
  getWorkerSettings,
  removeWorkerAvatar,
  removeWorkerPortfolioImage,
  updateMyWorkerProfile,
  updateWorkerSettings,
  uploadWorkerAvatar,
} from '../controllers/workerProfileController.js';

const router = express.Router();

/**
 * All worker routes require a valid JWT token verified by the `protect` middleware.
 * Role authorization (jobseeker only) is enforced inside each controller via requireWorker().
 */
router.use(protect);

// Authenticated worker profile
router.get('/profile', getMyWorkerProfile);
router.patch('/profile', updateMyWorkerProfile);
router.get('/settings', getWorkerSettings);
router.patch('/settings', updateWorkerSettings);
router.post('/profile/avatar', uploadProfileImage, uploadWorkerAvatar);
router.delete('/profile/avatar', removeWorkerAvatar);
router.post('/profile/portfolio', uploadProfileImage, addWorkerPortfolioImage);
router.delete('/profile/portfolio/:imageId', removeWorkerPortfolioImage);

// Dashboard
router.get('/dashboard', getWorkerDashboard);

// Job feed & detail
router.get('/jobs',                  getPublicJobs);
router.get('/jobs/:taskId',          getJobById);
router.post('/jobs/:taskId/apply',   applyForJob);

// My applications
router.get('/applications', getMyApplications);

// Requester-sent invitations for the authenticated worker
router.get('/requests', getIncomingRequests);
router.get('/requests/:requestId', getIncomingRequestById);
router.patch('/requests/:requestId/respond', respondToIncomingRequest);

export default router;
