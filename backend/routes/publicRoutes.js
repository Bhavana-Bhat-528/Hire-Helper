import express from 'express';
import User from '../models/User.js';
import Task from '../models/Task.js';
import Request from '../models/Request.js';

const router = express.Router();

/**
 * GET /api/public/stats
 * Returns real, non-fabricated platform metrics for the public landing page.
 */
router.get('/stats', async (req, res) => {
  try {
    const [
      skilledProfessionals,
      activeTasks,
      completedTasks,
      acceptedRequests,
      totalCommunity,
    ] = await Promise.all([
      User.countDocuments({ role: 'jobseeker' }),
      Task.countDocuments({ status: 'Open' }),
      Task.countDocuments({ status: 'Completed' }),
      Request.countDocuments({ status: 'accepted' }),
      User.countDocuments({}),
    ]);

    return res.json({
      success: true,
      stats: {
        skilledProfessionals,
        servicesAvailable: activeTasks,
        successfulConnections: completedTasks + acceptedRequests,
        growingCommunity: totalCommunity,
      },
    });
  } catch (error) {
    console.error('Error fetching public platform stats:', error);
    return res.status(500).json({ success: false, message: 'Unable to load platform statistics.' });
  }
});

export default router;

