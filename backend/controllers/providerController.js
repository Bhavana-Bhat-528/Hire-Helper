import User from '../models/User.js';
import Task from '../models/Task.js';

export const getProviders = async (req, res) => {
  try {
    const { search, category, location } = req.query;
    const filter = { role: 'jobseeker' };

    if (search && search.trim()) {
      filter.name = { $regex: search.trim(), $options: 'i' };
    }

    if (location && location.trim()) {
      filter.location = { $regex: location.trim(), $options: 'i' };
    }

    const providers = await User.find(filter)
      .select('name email phone avatarUrl role isVerified createdAt')
      .lean();

    // Attach completed tasks count for each provider to display real stats
    const providersWithStats = await Promise.all(
      providers.map(async (provider) => {
        const completedCount = await Task.countDocuments({
          assignedTo: provider._id,
          status: 'Completed',
        });
        const activeCount = await Task.countDocuments({
          assignedTo: provider._id,
          status: 'In Progress',
        });

        return {
          ...provider,
          id: provider._id,
          stats: {
            completedTasks: completedCount,
            activeTasks: activeCount,
          },
        };
      })
    );

    res.json({
      success: true,
      count: providersWithStats.length,
      providers: providersWithStats,
    });
  } catch (error) {
    console.error('Error fetching providers:', error);
    res.status(500).json({ message: 'Server error while fetching providers' });
  }
};

export const getProviderById = async (req, res) => {
  try {
    const provider = await User.findOne({ _id: req.params.id, role: 'jobseeker' })
      .select('name email phone avatarUrl role isVerified createdAt')
      .lean();

    if (!provider) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    const completedCount = await Task.countDocuments({
      assignedTo: provider._id,
      status: 'Completed',
    });

    res.json({
      success: true,
      provider: {
        ...provider,
        id: provider._id,
        stats: { completedTasks: completedCount },
      },
    });
  } catch (error) {
    console.error('Error fetching provider profile:', error);
    res.status(500).json({ message: 'Server error while fetching provider profile' });
  }
};
