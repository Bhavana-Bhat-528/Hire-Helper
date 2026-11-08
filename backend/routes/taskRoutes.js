import express from 'express';
import {
  createTask,
  getMyTasks,
  getTaskById,
  updateTaskStatus,
  requestProviderForTask,
} from '../controllers/taskController.js';
import { authMiddleware, authorizeRoles } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';

const router = express.Router();

router.use(authMiddleware, authorizeRoles('business'));

router.post('/', uploadSingleImage, createTask);
router.get('/my', getMyTasks);
router.get('/:id', getTaskById);
router.patch('/:id/status', updateTaskStatus);
router.post('/:id/request-provider', requestProviderForTask);

export default router;
