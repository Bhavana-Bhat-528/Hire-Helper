import express from 'express';
import {
  getWorkerDashboard,
  getPublicJobs,
  getJobById,
  applyForJob,
  getMyApplications,
} from '../controllers/workerController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

/**
 * All worker routes require a valid JWT token verified by the `protect` middleware.
 * Role authorization (jobseeker only) is enforced inside each controller via requireWorker().
 */
router.use(protect);

// Dashboard
router.get('/dashboard', getWorkerDashboard);

// Job feed & detail
router.get('/jobs',                  getPublicJobs);
router.get('/jobs/:taskId',          getJobById);
router.post('/jobs/:taskId/apply',   applyForJob);

// My applications
router.get('/applications', getMyApplications);

export default router;
