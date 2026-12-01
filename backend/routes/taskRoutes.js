import express from 'express';
import {
  createTask,
  getMyTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  requestProviderForTask,
  acceptTaskApplication,
  rejectTaskApplication,
  reopenTask,
} from '../controllers/taskController.js';
import { submitReviewAndComplete } from '../controllers/jobVerificationController.js';
import { authMiddleware, authorizeRoles } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';

const router = express.Router();

router.use(authMiddleware, authorizeRoles('business'));

router.post('/', uploadSingleImage, createTask);
router.get('/my', getMyTasks);
router.get('/:id', getTaskById);
router.put('/:id', updateTask);
router.patch('/:id', updateTask);
router.patch('/:id/status', updateTaskStatus);
router.post('/:id/complete-review', submitReviewAndComplete);
router.post('/:id/reopen', reopenTask);
router.post('/:id/request-provider', requestProviderForTask);
router.post('/:taskId/applications/:requestId/accept', acceptTaskApplication);
router.post('/:taskId/applications/:requestId/reject', rejectTaskApplication);

export default router;
