import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import mongoose from 'mongoose';
import { emitToUser } from '../socket.js';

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

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ message: 'Task title is required.' });
    }
    if (title.trim().length > 120) {
      return res.status(400).json({ message: 'Task title must be 120 characters or fewer.' });
    }
    if (typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ message: 'Task description is required.' });
    }
    if (!category || !ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({
        message: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`,
      });
    }
    if (budget === undefined || budget === null || budget === '' || !Number.isFinite(Number(budget)) || Number(budget) < 0) {
      return res.status(400).json({ message: 'Budget must be a non-negative number.' });
    }
    if (location !== undefined && typeof location !== 'string') {
      return res.status(400).json({ message: 'Location must be text.' });
    }
    if (!deadline) {
      return res.status(400).json({ message: 'Deadline date is required.' });
    }

    const deadlineDate = new Date(deadline);
    if (isNaN(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now()) {
      return res.status(400).json({ message: 'Deadline must be a valid future date and time.' });
    }

    let provider = null;
    if (requestedProviderId) {
      if (typeof requestedProviderId !== 'string' || !mongoose.isValidObjectId(requestedProviderId)) {
        return res.status(400).json({ message: 'A valid provider ID is required.' });
      }
      provider = await User.findOne({ _id: requestedProviderId, role: 'jobseeker' });
      if (!provider) {
        return res.status(404).json({ message: 'Service provider not found.' });
      }
    }

    if (imageUrl !== undefined && typeof imageUrl !== 'string') {
      return res.status(400).json({ message: 'Image URL must be text.' });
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
    if (provider) {
      const pendingRequest = await Request.create({
        task: savedTask._id,
        applicant: provider._id,
        coverMessage: 'The requester invited you to review this service request.',
        proposedPrice: Number(budget),
        status: 'pending',
        requestType: 'direct_invitation',
      });

      const notification = await Notification.create({
        user: provider._id,
        relatedTask: savedTask._id,
        relatedRequest: pendingRequest._id,
        type: 'REQUEST_RECEIVED',
        message: `${req.user.name} has requested you for the task: "${savedTask.title}".`,
      });

      emitToUser(provider._id.toString(), 'notification:new', {
        notification,
        type: 'REQUEST_RECEIVED',
        taskId: savedTask._id.toString(),
        requestId: pendingRequest._id.toString(),
      });
      emitToUser(provider._id.toString(), 'request:created', {
        requestId: pendingRequest._id.toString(),
        taskId: savedTask._id.toString(),
      });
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

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'A valid task ID is required.' });
    }
    if (typeof providerId !== 'string' || !mongoose.isValidObjectId(providerId)) {
      return res.status(400).json({ message: 'A valid providerId is required.' });
    }
    if (message !== undefined && (typeof message !== 'string' || message.trim().length > 500)) {
      return res.status(400).json({ message: 'Message must be text with at most 500 characters.' });
    }

    const task = await Task.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }

    if (task.status !== 'Open' || task.assignedTo) {
      return res.status(400).json({
        message: `Cannot send request to a provider for a task that is ${task.status}. Only Open tasks can be requested.`,
      });
    }
    if (task.deadline <= new Date()) {
      return res.status(400).json({ message: 'Cannot send a request for a task whose deadline has passed.' });
    }

    const provider = await User.findOne({ _id: providerId, role: 'jobseeker' });
    if (!provider) {
      return res.status(404).json({ message: 'Service provider not found.' });
    }

    const existingRequest = await Request.findOne({ task: task._id, applicant: provider._id });
    let request;
    if (existingRequest) {
      if (existingRequest.status === 'pending') {
        if (existingRequest.requestType === 'worker_application') {
          return res.status(409).json({
            message: `${provider.name} has already submitted an application for this task. Please review their application in My Requests.`,
          });
        }
        return res.status(409).json({
          message: `A request has already been sent to ${provider.name} and is currently pending their response.`,
        });
      }
      if (existingRequest.status === 'accepted') {
        return res.status(409).json({
          message: `${provider.name} has already been accepted for this task.`,
        });
      }
      // If previously declined/rejected, allow re-invitation
      existingRequest.status = 'pending';
      existingRequest.coverMessage = message?.trim() || 'Client direct service request';
      existingRequest.proposedPrice = task.budget;
      existingRequest.requestType = 'direct_invitation';
      existingRequest.respondedAt = null;
      existingRequest.responseMessage = '';
      await existingRequest.save();
      request = existingRequest;
    } else {
      try {
        request = await Request.create({
          task: task._id,
          applicant: provider._id,
          coverMessage: message?.trim() || 'Client direct service request',
          proposedPrice: task.budget,
          status: 'pending',
          requestType: 'direct_invitation',
        });
      } catch (error) {
        if (error.code === 11000) {
          return res.status(409).json({ message: 'A request already exists for this task and provider.' });
        }
        throw error;
      }
    }

    // Notify provider in their account
    const notification = await Notification.create({
      user: provider._id,
      relatedTask: task._id,
      relatedRequest: request._id,
      type: 'REQUEST_RECEIVED',
      message: `${req.user.name} has requested you for the task: "${task.title}".`,
    });

    emitToUser(provider._id.toString(), 'notification:new', {
      notification,
      type: 'REQUEST_RECEIVED',
      taskId: task._id.toString(),
      requestId: request._id.toString(),
    });
    emitToUser(provider._id.toString(), 'request:created', {
      requestId: request._id.toString(),
      taskId: task._id.toString(),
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
      message: `Request sent successfully to ${provider.name}!`,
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
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'A valid task ID is required.' });
    }
    const task = await Task.findOne({ _id: req.params.id, postedBy: req.user._id })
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

    if (status === 'Open') {
      if (task.status === 'Completed') {
        return res.status(400).json({ message: 'Completed tasks cannot be reopened.' });
      }
      if (task.deadline && new Date(task.deadline).getTime() <= Date.now()) {
        task.deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
      }
      task.assignedTo = null;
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
      message: `Task status updated to ${status}`,
      task: updatedTask,
    });
  } catch (error) {
    console.error('Error updating task status:', error);
    res.status(500).json({ message: 'Server error while updating status' });
  }
};

// Reopen a closed task
export const reopenTask = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Valid task ID is required.' });
    }

    const task = await Task.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }

    if (task.status === 'Completed') {
      return res.status(400).json({ message: 'Completed tasks cannot be reopened.' });
    }
    if (task.status === 'Open') {
      return res.status(400).json({ message: 'Task is already open.' });
    }
    if (task.status !== 'Closed') {
      return res.status(400).json({ message: `Tasks with status "${task.status}" cannot be reopened.` });
    }

    task.status = 'Open';
    task.assignedTo = null;

    if (req.body?.deadline) {
      const parsedDeadline = new Date(req.body.deadline);
      if (parsedDeadline.getTime() > Date.now()) {
        task.deadline = parsedDeadline;
      }
    }
    if (new Date(task.deadline).getTime() <= Date.now()) {
      task.deadline = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }

    await task.save();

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
      message: 'Task reopened successfully.',
      task: updatedTask,
    });
  } catch (error) {
    console.error('Error reopening task:', error);
    res.status(500).json({ message: error.message || 'Server error while reopening task' });
  }
};

// Accept a service provider's application for a task
export const acceptTaskApplication = async (req, res) => {
  try {
    const { taskId, requestId } = req.params;

    if (!mongoose.isValidObjectId(taskId) || !mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({ message: 'Valid task ID and request ID are required.' });
    }

    const task = await Task.findOne({ _id: taskId, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }

    if (task.status !== 'Open') {
      return res.status(400).json({
        message: `Cannot accept application. Task is currently ${task.status}.`,
      });
    }

    if (task.assignedTo) {
      return res.status(400).json({
        message: 'This task has already been assigned to another provider.',
      });
    }

    const application = await Request.findOne({ _id: requestId, task: task._id });
    if (!application) {
      return res.status(404).json({ message: 'Application request not found for this task.' });
    }

    if (application.status === 'accepted') {
      return res.status(400).json({ message: 'This application is already accepted.' });
    }

    // 1. Mark this application as accepted
    application.status = 'accepted';
    application.respondedAt = new Date();
    await application.save();

    // 2. Assign the provider to the task and transition task status to 'In Progress'
    task.assignedTo = application.applicant;
    task.status = 'In Progress';
    await task.save();

    // 3. Automatically reject any other pending applications for this task
    await Request.updateMany(
      {
        task: task._id,
        _id: { $ne: application._id },
        status: 'pending',
      },
      {
        $set: {
          status: 'rejected',
          respondedAt: new Date(),
        },
      }
    );

    // 4. Notify the accepted provider
    const acceptNotification = await Notification.create({
      user: application.applicant,
      relatedTask: task._id,
      relatedRequest: application._id,
      type: 'REQUEST_ACCEPTED',
      message: `Congratulations! ${req.user.name} accepted your application for "${task.title}".`,
    });

    try {
      const { emitToUser } = await import('../socket.js');
      emitToUser(application.applicant.toString(), 'notification:new', {
        notification: acceptNotification,
        type: 'REQUEST_ACCEPTED',
        taskId: task._id.toString(),
        requestId: application._id.toString(),
      });
    } catch {
      // quiet if socket emission fails
    }

    // 5. Return updated task with populated applicants and assigned provider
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
      message: 'Application accepted successfully! The provider is now assigned to your task.',
      task: updatedTask,
      application,
    });
  } catch (error) {
    console.error('Error accepting application:', error);
    res.status(500).json({ message: error.message || 'Server error while accepting application' });
  }
};

// Reject a service provider's application for a task
export const rejectTaskApplication = async (req, res) => {
  try {
    const { taskId, requestId } = req.params;

    if (!mongoose.isValidObjectId(taskId) || !mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({ message: 'Valid task ID and request ID are required.' });
    }

    const task = await Task.findOne({ _id: taskId, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }

    const application = await Request.findOne({ _id: requestId, task: task._id });
    if (!application) {
      return res.status(404).json({ message: 'Application request not found for this task.' });
    }

    if (application.status === 'rejected') {
      return res.status(400).json({ message: 'This application has already been rejected.' });
    }

    application.status = 'rejected';
    application.respondedAt = new Date();
    await application.save();

    // Notify the provider
    const rejectNotification = await Notification.create({
      user: application.applicant,
      relatedTask: task._id,
      relatedRequest: application._id,
      type: 'REQUEST_REJECTED',
      message: `Your application for "${task.title}" was declined by the requester.`,
    });

    try {
      const { emitToUser } = await import('../socket.js');
      emitToUser(application.applicant.toString(), 'notification:new', {
        notification: rejectNotification,
        type: 'REQUEST_REJECTED',
        taskId: task._id.toString(),
        requestId: application._id.toString(),
      });
    } catch {
      // quiet if socket emission fails
    }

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
      message: 'Application declined successfully.',
      task: updatedTask,
      application,
    });
  } catch (error) {
    console.error('Error rejecting application:', error);
    res.status(500).json({ message: error.message || 'Server error while rejecting application' });
  }
};
