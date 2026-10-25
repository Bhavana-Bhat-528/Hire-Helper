import express from 'express';
import { getMe, updateMe, uploadAvatar, listUsers } from '../controllers/userController.js';
import { authMiddleware } from '../middleware/auth.js';
import { uploadSingleImage } from '../middleware/upload.js';

const router = express.Router();

router.get('/all', listUsers);
router.get('/me', authMiddleware, getMe);
router.patch('/me', authMiddleware, updateMe);
router.post('/me/avatar', authMiddleware, uploadSingleImage, uploadAvatar);

export default router;
