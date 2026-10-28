import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';

const ALLOWED_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

// Create a new task (Service Request submitted by user)
export const createTask = async (req, res) => {
  try {
    const { title, description, category, budget, deadline, location, imageUrl, requestedProviderId } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ message: 'Task title is required.' });
    }
    if (!description || !description.trim()) {
      return res.status(400).json({ message: 'Task description is required.' });
    }
    if (!category || !ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({
        message: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`,
      });
    }
    if (budget === undefined || budget === null || Number(budget) < 0) {
      return res.status(400).json({ message: 'Budget must be a non-negative number.' });
    }
    if (!deadline) {
      return res.status(400).json({ message: 'Deadline date is required.' });
    }

    const deadlineDate = new Date(deadline);
    if (isNaN(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now()) {
      return res.status(400).json({ message: 'Deadline must be a valid future date and time.' });
    }

    let finalImageUrl = (imageUrl || '').trim();

    if (req.file) {
      try {
        const { isCloudinaryConfigured, uploadImageStream, saveLocallyFallback } = await import('../config/cloudinary.js');
        if (isCloudinaryConfigured()) {
          try {
            const uploadRes = await uploadImageStream(req.file.buffer, 'hire-helper/tasks');
            finalImageUrl = uploadRes.secure_url;
          } catch (cloudErr) {
            console.warn('Cloudinary upload failed for task image, using local fallback:', cloudErr.message);
            finalImageUrl = await saveLocallyFallback(req.file.buffer, req.file.originalname, 'task');
          }
        } else {
          finalImageUrl = await saveLocallyFallback(req.file.buffer, req.file.originalname, 'task');
        }
      } catch (uploadErr) {
        console.error('Error handling task file upload:', uploadErr);
      }
    }

    // A newly created task is always 'Open' with unassigned status.
    // The provider must review and decide whether to accept or decline.
    const task = new Task({
      title: title.trim(),
      description: description.trim(),
      category,
      budget: Number(budget),
      deadline: deadlineDate,
      location: (location || '').trim(),
      imageUrl: finalImageUrl,
      status: 'Open',
      postedBy: req.user._id,
      assignedTo: null,
    });

    const savedTask = await task.save();

    // If user initiated this request targeting a specific provider,
    // create a PENDING request record so the provider receives it in their dashboard.
    if (requestedProviderId) {
      const provider = await User.findOne({ _id: requestedProviderId, role: 'jobseeker' });
      if (provider) {
        const pendingRequest = await Request.create({
          task: savedTask._id,
          applicant: provider._id,
          coverMessage: 'Client direct request: Waiting for provider to review and respond',
          proposedPrice: Number(budget),
          status: 'pending',
          requestType: 'direct_invitation',
        });

        await Notification.create({
          user: provider._id,
          relatedTask: savedTask._id,
          relatedRequest: pendingRequest._id,
          type: 'REQUEST_RECEIVED',
          message: `${req.user.name} has requested you for the task: "${savedTask.title}".`,
        });
      }
    }

    const populatedTask = await Task.findById(savedTask._id)
      .populate('postedBy', 'name email phone avatarUrl')
      .populate('assignedTo', 'name email phone avatarUrl')
      .populate({
        path: 'applicants',
        populate: {
          path: 'applicant',
          select: 'name email phone avatarUrl role',
        },
      });

    res.status(201).json({
      success: true,
      message: 'Service request created successfully',
      task: populatedTask,
    });
  } catch (error) {
    console.error('Error creating task:', error);
    res.status(500).json({ message: error.message || 'Server error while creating task' });
  }
};

// Send a service request to a specific provider for an existing Open task
export const requestProviderForTask = async (req, res) => {
  try {
    const { providerId, message } = req.body;

    if (!providerId) {
      return res.status(400).json({ message: 'providerId is required.' });
    }

    const task = await Task.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }

    if (task.status !== 'Open') {
      return res.status(400).json({
        message: `Cannot send request to a provider for a task that is ${task.status}. Only Open tasks can be requested.`,
      });
    }

    const provider = await User.findOne({ _id: providerId, role: 'jobseeker' });
    if (!provider) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    // Check if a request already exists between this task and provider
    let request = await Request.findOne({ task: task._id, applicant: provider._id });
    if (request) {
      if (request.status === 'pending') {
        return res.status(400).json({
          message: `A request has already been sent to ${provider.name} and is currently pending their response.`,
        });
      }
      // If previously rejected, allow re-requesting
      request.status = 'pending';
      request.requestType = 'direct_invitation';
      request.coverMessage = message || 'Client direct service request';
      request.proposedPrice = task.budget;
      request.respondedAt = null;
      request.responseMessage = '';
      await request.save();
    } else {
      request = await Request.create({
        task: task._id,
        applicant: provider._id,
        coverMessage: message || 'Client direct service request',
        proposedPrice: task.budget,
        status: 'pending',
        requestType: 'direct_invitation',
      });
    }

    // Notify provider in their account
    await Notification.create({
      user: provider._id,
      relatedTask: task._id,
      relatedRequest: request._id,
      type: 'REQUEST_RECEIVED',
      message: `${req.user.name} has requested you for the task: "${task.title}".`,
    });

    const updatedTask = await Task.findById(task._id)
      .populate('postedBy', 'name email phone avatarUrl')
      .populate('assignedTo', 'name email phone avatarUrl')
      .populate({
        path: 'applicants',
        populate: {
          path: 'applicant',
          select: 'name email phone avatarUrl role',
        },
      });

    res.json({
      success: true,
      message: `Request sent to ${provider.name}. Waiting for provider to respond.`,
      task: updatedTask,
      request,
    });
  } catch (error) {
    console.error('Error requesting provider:', error);
    res.status(500).json({ message: error.message || 'Server error while requesting provider' });
  }
};

// Get requests submitted by the logged-in user
export const getMyTasks = async (req, res) => {
  try {
    const filter = { postedBy: req.user._id };

    if (req.query.status && req.query.status !== 'All') {
      filter.status = req.query.status;
    }

    if (req.query.category && req.query.category !== 'All') {
      filter.category = req.query.category;
    }

    const tasks = await Task.find(filter)
      .sort({ createdAt: -1 })
      .populate('assignedTo', 'name email phone avatarUrl')
      .populate({
        path: 'applicants',
        populate: {
          path: 'applicant',
          select: 'name email phone avatarUrl role',
        },
      });

    res.json({
      success: true,
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error('Error fetching user tasks:', error);
    res.status(500).json({ message: 'Server error while fetching tasks' });
  }
};

// Get a single task by ID
export const getTaskById = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id)
      .populate('postedBy', 'name email phone avatarUrl')
      .populate('assignedTo', 'name email phone avatarUrl')
      .populate({
        path: 'applicants',
        populate: {
          path: 'applicant',
          select: 'name email phone avatarUrl role',
        },
      });

    if (!task) {
      return res.status(404).json({ message: 'Task not found' });
    }

    res.json({ success: true, task });
  } catch (error) {
    console.error('Error fetching task details:', error);
    res.status(500).json({ message: 'Server error while fetching task' });
  }
};

// Update task status (e.g. user cancels an Open task or marks an In Progress task Completed)
export const updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Open', 'In Progress', 'Completed', 'Closed'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    const task = await Task.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized' });
    }

    task.status = status;
    await task.save();

    if (status === 'Completed' && task.assignedTo) {
      await Notification.create({
        user: task.assignedTo,
        relatedTask: task._id,
        type: 'TASK_COMPLETED',
        message: `Task "${task.title}" has been marked as Completed by the requester.`,
      });
    }

    const updatedTask = await Task.findById(task._id)
      .populate('assignedTo', 'name email phone avatarUrl')
      .populate({
        path: 'applicants',
        populate: {
          path: 'applicant',
          select: 'name email phone avatarUrl role',
        },
      });

    res.json({
      success: true,
      message: `Task status updated to ${status}`,
      task: updatedTask,
    });
  } catch (error) {
    console.error('Error updating task status:', error);
    res.status(500).json({ message: 'Server error while updating status' });
  }
};
