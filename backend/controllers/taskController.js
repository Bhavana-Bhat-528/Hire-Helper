import Task from '../models/Task.js';
import Request from '../models/Request.js';
import Notification from '../models/Notification.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import mongoose from 'mongoose';
import { emitToUser } from '../socket.js';
import { dispatchNotification } from '../services/notificationService.js';

const ALLOWED_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Cleaning',
  'Tutoring',
  'Delivery',
  'Design',
  'Other',
];

/**
 * Determines task editability and returns the reason/code if restricted.
 * Pure logic function that inspects the task and its related request interactions.
 */
export const computeTaskEditability = (task, requests = null) => {
  if (!task) {
    return {
      canEdit: false,
      code: 'TASK_NOT_FOUND',
      reason: 'Task not found.',
    };
  }

  // 1. Status checks
  if (task.status === 'Completed') {
    return {
      canEdit: false,
      code: 'TASK_COMPLETED',
      reason: 'Completed tasks cannot be edited.',
    };
  }

  if (task.status === 'Closed') {
    return {
      canEdit: false,
      code: 'TASK_CLOSED',
      reason: 'Closed or cancelled tasks cannot be edited.',
    };
  }

  // 2. Provider accepted / assigned check
  if (
    task.assignedTo ||
    task.status === 'Assigned' ||
    task.status === 'In Progress' ||
    task.status === 'Awaiting Review'
  ) {
    return {
      canEdit: false,
      code: 'TASK_ASSIGNED',
      reason: 'This task has already been assigned. Its agreed details can no longer be modified.',
    };
  }

  if (task.status !== 'Open') {
    return {
      canEdit: false,
      code: 'TASK_NOT_OPEN',
      reason: `Tasks with status "${task.status}" cannot be edited.`,
    };
  }

  // 3. Inspect related requests/applications
  const interactionList = requests !== null ? requests : (task.applicants || []);

  const hasAccepted = interactionList.some((r) => r.status === 'accepted');
  if (hasAccepted) {
    return {
      canEdit: false,
      code: 'TASK_ASSIGNED',
      reason: 'This task has already been assigned. Its agreed details can no longer be modified.',
    };
  }

  const pendingInteractions = interactionList.filter((r) => r.status === 'pending');
  if (pendingInteractions.length > 0) {
    const hasPendingWorkerApp = pendingInteractions.some(
      (r) => r.requestType === 'worker_application' || !r.requestType
    );
    const hasPendingDirectInv = pendingInteractions.some(
      (r) => r.requestType === 'direct_invitation'
    );

    if (hasPendingWorkerApp && hasPendingDirectInv) {
      return {
        canEdit: false,
        code: 'PENDING_INTERACTIONS',
        reason: 'Editing is unavailable because there are pending service provider applications and requests. Please resolve pending interactions first.',
      };
    }

    if (hasPendingWorkerApp) {
      return {
        canEdit: false,
        code: 'PENDING_WORKER_APPLICATION',
        reason: 'Editing is unavailable because a service provider has applied for this task. Please resolve the pending application first.',
      };
    }

    if (hasPendingDirectInv) {
      return {
        canEdit: false,
        code: 'PENDING_DIRECT_INVITATION',
        reason: "Editing is unavailable while you are waiting for a service provider's response.",
      };
    }
  }

  // Passed deadline alone does not lock editing when there are no pending interactions!
  return {
    canEdit: true,
    code: null,
    reason: null,
  };
};

/**
 * Async helper to fetch requests and evaluate task editability.
 */
export const getTaskEditability = async (taskIdOrTask, userId = null) => {
  let task = taskIdOrTask;
  if (!task || !task._id) {
    task = await Task.findById(taskIdOrTask);
  }
  if (!task) {
    return {
      canEdit: false,
      code: 'TASK_NOT_FOUND',
      reason: 'Task not found.',
    };
  }

  const taskOwnerId = task.postedBy?._id
    ? task.postedBy._id.toString()
    : (task.postedBy ? task.postedBy.toString() : null);

  const targetUserId = userId?._id
    ? userId._id.toString()
    : (userId ? userId.toString() : null);

  if (targetUserId && taskOwnerId && taskOwnerId !== targetUserId) {
    return {
      canEdit: false,
      code: 'UNAUTHORIZED',
      reason: 'You are not authorized to edit this task.',
    };
  }

  const requests = await Request.find({ task: task._id });
  return computeTaskEditability(task, requests);
};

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

      await dispatchNotification({
        recipientId: provider._id,
        relatedTask: savedTask,
        relatedRequest: pendingRequest,
        type: 'REQUEST_RECEIVED',
        message: `${req.user.name} has requested you for the task: "${savedTask.title}".`,
        title: `Service Request from ${req.user.name}`,
        taskTitle: savedTask.title,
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
      if (existingRequest.status === 'rejected') {
        return res.status(409).json({
          message: `${provider.name} has previously declined this task request. You cannot send another request to this provider for the same task.`,
        });
      }
    }

    let request;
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

    // Notify provider in their account and via email according to preferences
    await dispatchNotification({
      recipientId: provider._id,
      relatedTask: task,
      relatedRequest: request,
      type: 'REQUEST_RECEIVED',
      message: `${req.user.name} has requested you for the task: "${task.title}".`,
      title: `Service Request from ${req.user.name}`,
      taskTitle: task.title,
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

    const enrichedTasks = tasks.map((t) => {
      const obj = t.toJSON();
      const editability = computeTaskEditability(t, t.applicants || []);
      obj.isEditable = editability.canEdit;
      obj.editRestrictionReason = editability.reason;
      obj.editRestrictionCode = editability.code;
      return obj;
    });

    res.json({
      success: true,
      count: enrichedTasks.length,
      tasks: enrichedTasks,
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

    const taskObj = task.toJSON();
    const editability = await getTaskEditability(task, req.user._id);
    taskObj.isEditable = editability.canEdit;
    taskObj.editRestrictionReason = editability.reason;
    taskObj.editRestrictionCode = editability.code;

    if (task.status === 'Completed') {
      taskObj.review = await Review.findOne({ task: task._id })
        .populate('requester', 'name avatarUrl')
        .lean();
    }
    res.json({ success: true, task: taskObj });
  } catch (error) {
    console.error('Error fetching task details:', error);
    res.status(500).json({ message: 'Server error while fetching task' });
  }
};

// Update an eligible task (user modifies deadline, location, time, budget)
export const updateTask = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'A valid task ID is required.' });
    }

    const task = await Task.findOne({ _id: req.params.id, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }

    // 1. Mandatory backend validation of editability rules
    const editability = await getTaskEditability(task, req.user._id);
    if (!editability.canEdit) {
      return res.status(409).json({
        success: false,
        message: editability.reason,
        code: editability.code,
      });
    }

    // 2. Concurrency safeguard: ensure task is still Open and no pending/accepted requests exist
    const activeRequestsCount = await Request.countDocuments({
      task: task._id,
      status: { $in: ['pending', 'accepted'] },
    });
    if (activeRequestsCount > 0 || task.status !== 'Open' || task.assignedTo) {
      return res.status(409).json({
        success: false,
        message: 'Task state changed concurrently and cannot be edited at this time.',
        code: 'CONCURRENT_LOCK_CONFLICT',
      });
    }

    const {
      title,
      description,
      category,
      budget,
      deadline,
      location,
      serviceTime,
    } = req.body;

    // Validate fields if provided
    if (budget !== undefined && budget !== null && budget !== '') {
      if (!Number.isFinite(Number(budget)) || Number(budget) < 0) {
        return res.status(400).json({ message: 'Budget must be a non-negative number.' });
      }
      task.budget = Number(budget);
    }

    if (deadline !== undefined && deadline !== null && deadline !== '') {
      const deadlineDate = new Date(deadline);
      if (isNaN(deadlineDate.getTime()) || deadlineDate.getTime() <= Date.now()) {
        return res.status(400).json({ message: 'Deadline must be a valid future date and time.' });
      }
      task.deadline = deadlineDate;
    }

    if (location !== undefined) {
      if (typeof location !== 'string') {
        return res.status(400).json({ message: 'Location must be text.' });
      }
      task.location = location.trim();
    }

    if (serviceTime !== undefined) {
      if (typeof serviceTime !== 'string') {
        return res.status(400).json({ message: 'Service time must be text.' });
      }
      task.serviceTime = serviceTime.trim();
    }

    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) {
        return res.status(400).json({ message: 'Task title cannot be empty.' });
      }
      if (title.trim().length > 120) {
        return res.status(400).json({ message: 'Task title must be 120 characters or fewer.' });
      }
      task.title = title.trim();
    }

    if (description !== undefined) {
      if (typeof description !== 'string' || !description.trim()) {
        return res.status(400).json({ message: 'Task description cannot be empty.' });
      }
      task.description = description.trim();
    }

    if (category !== undefined) {
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({
          message: `Category must be one of: ${ALLOWED_CATEGORIES.join(', ')}`,
        });
      }
      task.category = category;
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

    const taskObj = updatedTask.toJSON();
    const freshEditability = await getTaskEditability(updatedTask, req.user._id);
    taskObj.isEditable = freshEditability.canEdit;
    taskObj.editRestrictionReason = freshEditability.reason;
    taskObj.editRestrictionCode = freshEditability.code;

    res.json({
      success: true,
      message: 'Task updated successfully.',
      task: taskObj,
    });
  } catch (error) {
    console.error('Error updating task:', error);
    res.status(500).json({ message: error.message || 'Server error while updating task' });
  }
};

// Update task status (e.g. user cancels an Open task).
// Assigned tasks cannot bypass the two-stage OTP + review completion workflow.
export const updateTaskStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Open', 'Closed'];

    if (status === 'Completed') {
      return res.status(400).json({
        message: 'Direct manual completion is disabled. Tasks must complete the two-stage OTP verification and review workflow.',
      });
    }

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
      await dispatchNotification({
        recipientId: task.assignedTo,
        relatedTask: task,
        type: 'TASK_COMPLETED',
        message: `Task "${task.title}" has been marked as Completed by the requester.`,
        title: `Task Completed: "${task.title}"`,
        taskTitle: task.title,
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
    task.agreedTerms = null;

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

    // 1. Mark this application as accepted & create immutable agreed terms snapshot
    const agreedCost =
      application.proposedPrice !== undefined && application.proposedPrice !== null
        ? application.proposedPrice
        : task.budget;

    const serviceTimeStr =
      task.serviceTime ||
      (task.deadline
        ? new Date(task.deadline).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '');

    const termsSnapshot = {
      title: task.title,
      description: task.description,
      category: task.category,
      agreedCost: Number(agreedCost),
      location: task.location || '',
      serviceDate: task.deadline,
      serviceTime: serviceTimeStr,
      snapshotAt: new Date(),
    };

    application.status = 'accepted';
    application.respondedAt = new Date();
    application.agreedTerms = termsSnapshot;
    await application.save();

    // 2. Assign the provider to the task, lock agreed snapshot, and initialize two-stage verification
    task.assignedTo = application.applicant;
    task.status = 'Assigned';
    task.agreedTerms = termsSnapshot;
    task.verification = {
      ...(task.verification || {}),
      stage: 'NOT_STARTED',
    };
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
    await dispatchNotification({
      recipientId: application.applicant,
      relatedTask: task,
      relatedRequest: application,
      type: 'REQUEST_ACCEPTED',
      message: `Congratulations! ${req.user.name} accepted your application for "${task.title}".`,
      title: `Application Accepted: "${task.title}"`,
      taskTitle: task.title,
    });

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
    await dispatchNotification({
      recipientId: application.applicant,
      relatedTask: task,
      relatedRequest: application,
      type: 'REQUEST_REJECTED',
      message: `Your application for "${task.title}" was declined by the requester.`,
      title: `Application Declined: "${task.title}"`,
      taskTitle: task.title,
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
      message: 'Application declined successfully.',
      task: updatedTask,
      application,
    });
  } catch (error) {
    console.error('Error rejecting application:', error);
    res.status(500).json({ message: error.message || 'Server error while rejecting application' });
  }
};
