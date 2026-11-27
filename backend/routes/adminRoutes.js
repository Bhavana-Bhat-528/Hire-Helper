import express from 'express';
import { authMiddleware, authorizeRoles } from '../middleware/auth.js';
import { getStats, getAnalytics } from '../controllers/admin/dashboardController.js';
import {
  listUsers, getUser, suspendUser, reactivateUser, verifyUser, deleteUser,
} from '../controllers/admin/userController.js';
import {
  listTasks, closeTask, deleteTask, listRequests,
} from '../controllers/admin/taskController.js';
import {
  getAudienceCount, listAnnouncements, sendAnnouncement,
} from '../controllers/admin/announcementController.js';
import { listAuditLogs } from '../controllers/admin/auditController.js';

const router = express.Router();

// Every route below needs a signed-in admin
router.use(authMiddleware, authorizeRoles('admin'));

// Overview + Analytics
router.get('/stats', getStats);
router.get('/analytics', getAnalytics);

// Users
router.get('/users', listUsers);
router.get('/users/:id', getUser);
router.patch('/users/:id/suspend', suspendUser);
router.patch('/users/:id/reactivate', reactivateUser);
router.patch('/users/:id/verify', verifyUser);
router.delete('/users/:id', deleteUser);

// Tasks + Requests
router.get('/tasks', listTasks);
router.patch('/tasks/:id/close', closeTask);
router.delete('/tasks/:id', deleteTask);
router.get('/requests', listRequests);

// Announcements
router.get('/announcements', listAnnouncements);
router.get('/announcements/audience-count', getAudienceCount);
router.post('/announcements', sendAnnouncement);

// Activity log
router.get('/audit-logs', listAuditLogs);

export default router;
