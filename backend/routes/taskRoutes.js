import express from 'express';
import {
  createTask,
  getMyTasks,
  getTaskById,
  updateTaskStatus,
  requestProviderForTask,
} from '../controllers/taskController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

router.use(authMiddleware);

router.post('/', createTask);
router.get('/my', getMyTasks);
router.get('/:id', getTaskById);
router.patch('/:id/status', updateTaskStatus);
router.post('/:id/request-provider', requestProviderForTask);

export default router;
