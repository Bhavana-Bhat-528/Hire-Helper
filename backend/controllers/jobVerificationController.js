import mongoose from 'mongoose';
import Task from '../models/Task.js';
import Notification from '../models/Notification.js';
import Review from '../models/Review.js';
import User from '../models/User.js';
import { emitToUser } from '../socket.js';
import { dispatchNotification } from '../services/notificationService.js';
import { getWorkerRatingSummary } from '../utils/reviewStats.js';
import {
  JOB_OTP_TTL_MS,
  JOB_OTP_MAX_ATTEMPTS,
  generateSixDigitOtp,
  hashJobOtp,
  verifyJobOtpHash,
  decryptOtpFromNotification,
  getCooldownRemainingSeconds,
} from '../utils/jobOtp.js';
import { sendJobVerificationOtpEmail } from '../utils/jobOtpEmail.js';

async function clearTaskOtpNotifications(taskId, stage) {
  await Notification.updateMany(
    { relatedTask: taskId, otpStage: stage, otpCiphertext: { $ne: null } },
    { $set: { otpCiphertext: null } }
  );
}

function emitTaskUpdate(task, extra = {}) {
  const payload = {
    taskId: task._id.toString(),
    status: task.status,
    verificationStage: task.verification?.stage || 'NOT_STARTED',
    ...extra,
  };
  if (task.postedBy) {
    const requesterId = task.postedBy._id ? task.postedBy._id.toString() : task.postedBy.toString();
    emitToUser(requesterId, 'task:updated', payload);
  }
  if (task.assignedTo) {
    const workerId = task.assignedTo._id ? task.assignedTo._id.toString() : task.assignedTo.toString();
    emitToUser(workerId, 'task:updated', payload);
  }
}

async function requireAssignedWorkerTask(req, res, selectExtra = '') {
  const worker = await User.findById(req.userId);
  if (!worker) {
    res.status(401).json({ message: 'Authentication required. Worker account not found.' });
    return null;
  }
  if (worker.role !== 'jobseeker') {
    res.status(403).json({ message: 'Access denied. Only skilled workers can perform this action.' });
    return null;
  }
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) {
    res.status(400).json({ message: 'A valid task ID is required.' });
    return null;
  }
  const query = Task.findById(taskId);
  if (selectExtra) query.select(selectExtra);
  const task = await query;
  if (!task) {
    res.status(404).json({ message: 'Task not found.' });
    return null;
  }
  if (!task.assignedTo || task.assignedTo.toString() !== worker._id.toString()) {
    res.status(403).json({ message: 'Access denied. Only the assigned worker can verify this task.' });
    return null;
  }
  return { worker, task };
}

/**
 * POST /api/worker/jobs/:taskId/start-otp/request
 */
export const requestStartOtp = async (req, res) => {
  try {
    const ctx = await requireAssignedWorkerTask(req, res);
    if (!ctx) return;
    const { worker, task } = ctx;

    if (task.status === 'Completed' || task.status === 'Closed') {
      return res.status(409).json({ message: `Cannot start a task with status "${task.status}".` });
    }
    if (task.status === 'In Progress' || task.status === 'Awaiting Review') {
      return res.status(409).json({ message: 'Work has already been started for this task.' });
    }
    const stage = task.verification?.stage || 'NOT_STARTED';
    if (!['NOT_STARTED', 'START_OTP_PENDING'].includes(stage)) {
      return res.status(409).json({ message: 'Start verification is already completed for this task.' });
    }

    const now = new Date();
    const cooldownRemaining = getCooldownRemainingSeconds(task.verification?.startOtpIssuedAt, now);
    if (cooldownRemaining > 0) {
      return res.status(429).json({
        message: `Please wait ${cooldownRemaining}s before requesting another start OTP.`,
        cooldownRemaining,
      });
    }

    const otp = generateSixDigitOtp();
    const expiresAt = new Date(now.getTime() + JOB_OTP_TTL_MS);

    await Task.updateOne(
      { _id: task._id, assignedTo: worker._id },
      {
        $set: {
          'verification.stage': 'START_OTP_PENDING',
          'verification.startOtpHash': hashJobOtp(otp),
          'verification.startOtpIssuedAt': now,
          'verification.startOtpExpiresAt': expiresAt,
          'verification.startOtpAttempts': 0,
        },
      }
    );

    await clearTaskOtpNotifications(task._id, 'start');

    const requester = await User.findById(task.postedBy).select('name email role isVerified').lean();

    const notifResult = await dispatchNotification({
      recipientId: task.postedBy,
      relatedTask: task,
      type: 'START_OTP_REQUESTED',
      message: `Work Start Verification: ${worker.name} has arrived for "${task.title}" and requested a start verification OTP. Share this code with them to confirm that work has started.`,
      title: `Work Start Verification: "${task.title}"`,
      taskTitle: task.title,
      otpCode: otp,
      otpStage: 'start',
      otpExpiresAt: expiresAt,
      skipEmail: true,
    });

    let emailSent = false;
    let emailError = '';
    try {
      if (!requester?.email) {
        throw new Error('Customer does not have a registered email address.');
      }
      await sendJobVerificationOtpEmail({
        requesterEmail: requester.email,
        requesterName: requester.name,
        workerName: worker.name,
        taskTitle: task.title,
        stage: 'start',
        otp,
      });
      emailSent = true;
    } catch (mailErr) {
      emailError = mailErr.message || 'Email delivery failed.';
      console.error('Failed to send Start OTP email:', emailError);
    }

    await Task.updateOne(
      { _id: task._id },
      {
        $set: {
          'verification.startOtpEmailSent': emailSent,
          'verification.startOtpEmailError': emailError,
        },
      }
    );

    const refreshed = await Task.findById(task._id).lean();
    emitTaskUpdate(refreshed);

    const inAppSent = Boolean(notifResult?.inAppSent);
    const message = emailSent
      ? 'Verification OTP has been sent to the customer through HireHelper notification and registered email.'
      : inAppSent
        ? 'Start verification OTP was sent via HireHelper notification, but email delivery failed. You can retry sending the email.'
        : 'Start verification OTP was generated, but delivery encountered an issue.';

    return res.json({
      success: true,
      inAppSent,
      emailSent,
      ...(emailError ? { emailError } : {}),
      message,
      expiresAt,
      cooldownSeconds: 60,
      verificationStage: 'START_OTP_PENDING',
    });
  } catch (error) {
    console.error('Error requesting start OTP:', error);
    return res.status(500).json({ message: 'Server error while generating start OTP.' });
  }
};

/**
 * POST /api/worker/jobs/:taskId/start-otp/verify
 */
export const verifyStartOtp = async (req, res) => {
  try {
    const ctx = await requireAssignedWorkerTask(
      req,
      res,
      '+verification.startOtpHash +verification.startOtpAttempts'
    );
    if (!ctx) return;
    const { worker, task } = ctx;

    const otp = String(req.body?.otp ?? '').trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit OTP.' });
    }

    const v = task.verification || {};
    if (v.stage !== 'START_OTP_PENDING' || !v.startOtpHash) {
      return res.status(409).json({ message: 'No active start OTP found. Please request a new code.' });
    }

    const now = new Date();
    if (!v.startOtpExpiresAt || new Date(v.startOtpExpiresAt).getTime() <= now.getTime()) {
      await Task.updateOne(
        { _id: task._id },
        { $set: { 'verification.startOtpHash': null } }
      );
      await clearTaskOtpNotifications(task._id, 'start');
      return res.status(400).json({ message: 'This start OTP has expired. Please request a new code.' });
    }

    if ((v.startOtpAttempts || 0) >= JOB_OTP_MAX_ATTEMPTS) {
      await Task.updateOne(
        { _id: task._id },
        { $set: { 'verification.startOtpHash': null } }
      );
      await clearTaskOtpNotifications(task._id, 'start');
      return res.status(429).json({ message: 'Too many incorrect attempts. Please request a new start OTP.' });
    }

    if (!verifyJobOtpHash(otp, v.startOtpHash)) {
      const nextAttempts = (v.startOtpAttempts || 0) + 1;
      const exhausted = nextAttempts >= JOB_OTP_MAX_ATTEMPTS;
      await Task.updateOne(
        { _id: task._id },
        {
          $inc: { 'verification.startOtpAttempts': 1 },
          ...(exhausted ? { $set: { 'verification.startOtpHash': null } } : {}),
        }
      );
      if (exhausted) {
        await clearTaskOtpNotifications(task._id, 'start');
        return res.status(429).json({
          message: 'Maximum OTP attempts reached. This code has been invalidated — please request a new start OTP.',
        });
      }
      const remaining = JOB_OTP_MAX_ATTEMPTS - nextAttempts;
      return res.status(400).json({
        message: `Incorrect start OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        attemptsRemaining: remaining,
      });
    }

    // Atomic transition: START_OTP_PENDING -> IN_PROGRESS (single-use enforcement)
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        assignedTo: worker._id,
        'verification.stage': 'START_OTP_PENDING',
        'verification.startOtpHash': v.startOtpHash,
      },
      {
        $set: {
          status: 'In Progress',
          'verification.stage': 'IN_PROGRESS',
          'verification.startOtpHash': null,
          'verification.startVerifiedAt': now,
        },
      },
      { new: true }
    ).lean();

    if (!updatedTask) {
      return res.status(409).json({ message: 'Start OTP has already been used or superseded.' });
    }

    await clearTaskOtpNotifications(task._id, 'start');

    await Promise.all([
      dispatchNotification({
        recipientId: task.postedBy,
        relatedTask: updatedTask,
        type: 'START_OTP_VERIFIED',
        message: `Work has officially started on "${updatedTask.title}" by ${worker.name}.`,
        title: `Work Started: "${updatedTask.title}"`,
        taskTitle: updatedTask.title,
      }),
      dispatchNotification({
        recipientId: worker._id,
        relatedTask: updatedTask,
        type: 'START_OTP_VERIFIED',
        message: `Start Verified! You can now begin working on "${updatedTask.title}".`,
        title: `Start Verified: "${updatedTask.title}"`,
        taskTitle: updatedTask.title,
        skipEmail: true,
      }),
    ]);

    emitTaskUpdate(updatedTask);

    return res.json({
      success: true,
      message: 'Start Verified! You can now begin working.',
      task: updatedTask,
    });
  } catch (error) {
    console.error('Error verifying start OTP:', error);
    return res.status(500).json({ message: 'Server error while verifying start OTP.' });
  }
};

/**
 * POST /api/worker/jobs/:taskId/completion-otp/request
 */
export const requestCompletionOtp = async (req, res) => {
  try {
    const ctx = await requireAssignedWorkerTask(req, res);
    if (!ctx) return;
    const { worker, task } = ctx;

    if (task.status === 'Completed' || task.status === 'Closed') {
      return res.status(409).json({ message: `This task is already ${task.status}.` });
    }
    if (task.status === 'Awaiting Review' || task.verification?.stage === 'AWAITING_REVIEW') {
      return res.status(409).json({ message: 'Completion has already been verified and is awaiting customer review.' });
    }

    const stage = task.verification?.stage || 'NOT_STARTED';
    const isLegacyInProgress = task.status === 'In Progress' && stage === 'NOT_STARTED';
    const canRequestCompletion =
      stage === 'IN_PROGRESS' || stage === 'COMPLETION_OTP_PENDING' || isLegacyInProgress;

    if (!canRequestCompletion) {
      return res.status(409).json({
        message: 'Start verification must be completed before requesting a completion OTP.',
      });
    }

    const now = new Date();
    const cooldownRemaining = getCooldownRemainingSeconds(task.verification?.completionOtpIssuedAt, now);
    if (cooldownRemaining > 0) {
      return res.status(429).json({
        message: `Please wait ${cooldownRemaining}s before requesting another completion OTP.`,
        cooldownRemaining,
      });
    }

    const otp = generateSixDigitOtp();
    const expiresAt = new Date(now.getTime() + JOB_OTP_TTL_MS);

    await Task.updateOne(
      { _id: task._id, assignedTo: worker._id },
      {
        $set: {
          status: 'In Progress',
          'verification.stage': 'COMPLETION_OTP_PENDING',
          'verification.completionOtpHash': hashJobOtp(otp),
          'verification.completionOtpIssuedAt': now,
          'verification.completionOtpExpiresAt': expiresAt,
          'verification.completionOtpAttempts': 0,
        },
      }
    );

    await clearTaskOtpNotifications(task._id, 'completion');

    const requester = await User.findById(task.postedBy).select('name email role isVerified').lean();

    const notifResult = await dispatchNotification({
      recipientId: task.postedBy,
      relatedTask: task,
      type: 'COMPLETION_OTP_REQUESTED',
      message: `Job Completion Verification: ${worker.name} has requested confirmation that "${task.title}" is completed. Please share the following verification code with them.`,
      title: `Job Completion Verification: "${task.title}"`,
      taskTitle: task.title,
      otpCode: otp,
      otpStage: 'completion',
      otpExpiresAt: expiresAt,
      skipEmail: true,
    });

    let emailSent = false;
    let emailError = '';
    try {
      if (!requester?.email) {
        throw new Error('Customer does not have a registered email address.');
      }
      await sendJobVerificationOtpEmail({
        requesterEmail: requester.email,
        requesterName: requester.name,
        workerName: worker.name,
        taskTitle: task.title,
        stage: 'completion',
        otp,
      });
      emailSent = true;
    } catch (mailErr) {
      emailError = mailErr.message || 'Email delivery failed.';
      console.error('Failed to send Completion OTP email:', emailError);
    }

    await Task.updateOne(
      { _id: task._id },
      {
        $set: {
          'verification.completionOtpEmailSent': emailSent,
          'verification.completionOtpEmailError': emailError,
        },
      }
    );

    const refreshed = await Task.findById(task._id).lean();
    emitTaskUpdate(refreshed);

    const inAppSent = Boolean(notifResult?.inAppSent);
    const message = emailSent
      ? 'Verification OTP has been sent to the customer through HireHelper notification and registered email.'
      : inAppSent
        ? 'Completion verification OTP was sent via HireHelper notification, but email delivery failed. You can retry sending the email.'
        : 'Completion verification OTP was generated, but delivery encountered an issue.';

    return res.json({
      success: true,
      inAppSent,
      emailSent,
      ...(emailError ? { emailError } : {}),
      message,
      expiresAt,
      cooldownSeconds: 60,
      verificationStage: 'COMPLETION_OTP_PENDING',
    });
  } catch (error) {
    console.error('Error requesting completion OTP:', error);
    return res.status(500).json({ message: 'Server error while generating completion OTP.' });
  }
};

/**
 * POST /api/worker/jobs/:taskId/completion-otp/verify
 */
export const verifyCompletionOtp = async (req, res) => {
  try {
    const ctx = await requireAssignedWorkerTask(
      req,
      res,
      '+verification.completionOtpHash +verification.completionOtpAttempts'
    );
    if (!ctx) return;
    const { worker, task } = ctx;

    const otp = String(req.body?.otp ?? '').trim();
    if (!/^\d{6}$/.test(otp)) {
      return res.status(400).json({ message: 'Please enter a valid 6-digit OTP.' });
    }

    const v = task.verification || {};
    if (v.stage !== 'COMPLETION_OTP_PENDING' || !v.completionOtpHash) {
      return res.status(409).json({ message: 'No active completion OTP found. Please request a new code.' });
    }

    const now = new Date();
    if (!v.completionOtpExpiresAt || new Date(v.completionOtpExpiresAt).getTime() <= now.getTime()) {
      await Task.updateOne(
        { _id: task._id },
        { $set: { 'verification.completionOtpHash': null } }
      );
      await clearTaskOtpNotifications(task._id, 'completion');
      return res.status(400).json({ message: 'This completion OTP has expired. Please request a new code.' });
    }

    if ((v.completionOtpAttempts || 0) >= JOB_OTP_MAX_ATTEMPTS) {
      await Task.updateOne(
        { _id: task._id },
        { $set: { 'verification.completionOtpHash': null } }
      );
      await clearTaskOtpNotifications(task._id, 'completion');
      return res.status(429).json({ message: 'Too many incorrect attempts. Please request a new completion OTP.' });
    }

    if (!verifyJobOtpHash(otp, v.completionOtpHash)) {
      const nextAttempts = (v.completionOtpAttempts || 0) + 1;
      const exhausted = nextAttempts >= JOB_OTP_MAX_ATTEMPTS;
      await Task.updateOne(
        { _id: task._id },
        {
          $inc: { 'verification.completionOtpAttempts': 1 },
          ...(exhausted ? { $set: { 'verification.completionOtpHash': null } } : {}),
        }
      );
      if (exhausted) {
        await clearTaskOtpNotifications(task._id, 'completion');
        return res.status(429).json({
          message: 'Maximum OTP attempts reached. This code has been invalidated — please request a new completion OTP.',
        });
      }
      const remaining = JOB_OTP_MAX_ATTEMPTS - nextAttempts;
      return res.status(400).json({
        message: `Incorrect completion OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        attemptsRemaining: remaining,
      });
    }

    // Atomic transition: COMPLETION_OTP_PENDING -> AWAITING_REVIEW
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        assignedTo: worker._id,
        'verification.stage': 'COMPLETION_OTP_PENDING',
        'verification.completionOtpHash': v.completionOtpHash,
      },
      {
        $set: {
          status: 'Awaiting Review',
          'verification.stage': 'AWAITING_REVIEW',
          'verification.completionOtpHash': null,
          'verification.completionVerifiedAt': now,
        },
      },
      { new: true }
    ).lean();

    if (!updatedTask) {
      return res.status(409).json({ message: 'Completion OTP has already been used or superseded.' });
    }

    await clearTaskOtpNotifications(task._id, 'completion');

    await Promise.all([
      dispatchNotification({
        recipientId: task.postedBy,
        relatedTask: updatedTask,
        type: 'REVIEW_REQUESTED',
        message: `${worker.name} verified completion of "${updatedTask.title}". Please review their work to officially complete the job.`,
        title: `Review Requested: "${updatedTask.title}"`,
        taskTitle: updatedTask.title,
      }),
      dispatchNotification({
        recipientId: worker._id,
        relatedTask: updatedTask,
        type: 'COMPLETION_OTP_VERIFIED',
        message: `Job completion verified for "${updatedTask.title}"! Waiting for customer review and final closure.`,
        title: `Completion Verified: "${updatedTask.title}"`,
        taskTitle: updatedTask.title,
        skipEmail: true,
      }),
    ]);

    emitTaskUpdate(updatedTask);

    return res.json({
      success: true,
      message: 'Job Completion Verified Successfully!',
      task: updatedTask,
    });
  } catch (error) {
    console.error('Error verifying completion OTP:', error);
    return res.status(500).json({ message: 'Server error while verifying completion OTP.' });
  }
};

/**
 * POST /api/tasks/:id/complete-review
 * Requester submits an optional review (1–5 stars + optional comment) or skips review,
 * and officially transitions the task from Awaiting Review -> Completed.
 */
export const submitReviewAndComplete = async (req, res) => {
  try {
    const taskId = req.params.id;
    if (!mongoose.isValidObjectId(taskId)) {
      return res.status(400).json({ message: 'A valid task ID is required.' });
    }

    const task = await Task.findOne({ _id: taskId, postedBy: req.user._id });
    if (!task) {
      return res.status(404).json({ message: 'Task not found or unauthorized.' });
    }
    if (task.status === 'Completed') {
      return res.status(409).json({ message: 'This task has already been completed.' });
    }
    if (task.status !== 'Awaiting Review' || task.verification?.stage !== 'AWAITING_REVIEW') {
      return res.status(409).json({
        message: 'Completion OTP verification must be completed by the service provider before closing this task.',
      });
    }
    if (!task.assignedTo) {
      return res.status(409).json({ message: 'No service provider is assigned to this task.' });
    }

    const skipReview = Boolean(req.body?.skipReview);
    let createdReview = null;

    if (!skipReview) {
      const ratingNum = Number(req.body?.rating);
      if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        return res.status(400).json({ message: 'Please select a star rating between 1 and 5.' });
      }
      const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
      if (comment.length > 1000) {
        return res.status(400).json({ message: 'Review description must be 1000 characters or fewer.' });
      }

      const existingReview = await Review.findOne({ task: task._id });
      if (existingReview) {
        return res.status(409).json({ message: 'A review has already been submitted for this task.' });
      }

      createdReview = await Review.create({
        task: task._id,
        requester: req.user._id,
        worker: task.assignedTo,
        rating: ratingNum,
        comment,
      });
    }

    const now = new Date();
    const completedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        postedBy: req.user._id,
        status: 'Awaiting Review',
        'verification.stage': 'AWAITING_REVIEW',
      },
      {
        $set: {
          status: 'Completed',
          'verification.stage': 'COMPLETED',
          'verification.completedAt': now,
          'verification.reviewSubmitted': !skipReview,
          'verification.reviewSkipped': skipReview,
        },
      },
      { new: true }
    );

    if (!completedTask) {
      if (createdReview) {
        await Review.deleteOne({ _id: createdReview._id });
      }
      return res.status(409).json({ message: 'This task was already completed.' });
    }

    const workerMsg = createdReview
      ? `"${completedTask.title}" is officially completed! ${req.user.name} left a ${createdReview.rating}-star review.`
      : `"${completedTask.title}" has been officially marked as Completed by ${req.user.name}.`;

    await Promise.all([
      dispatchNotification({
        recipientId: completedTask.assignedTo,
        relatedTask: completedTask,
        type: createdReview ? 'REVIEW_SUBMITTED' : 'TASK_COMPLETED',
        message: workerMsg,
        title: `Job Completed: "${completedTask.title}"`,
        taskTitle: completedTask.title,
      }),
      dispatchNotification({
        recipientId: req.user._id,
        relatedTask: completedTask,
        type: 'TASK_COMPLETED',
        message: `You have officially completed and closed "${completedTask.title}".`,
        title: `Task Closed: "${completedTask.title}"`,
        taskTitle: completedTask.title,
        skipEmail: true,
      }),
    ]);

    const populatedTask = await Task.findById(completedTask._id)
      .populate('postedBy', 'name email phone avatarUrl')
      .populate('assignedTo', 'name email phone avatarUrl')
      .populate({
        path: 'applicants',
        populate: { path: 'applicant', select: 'name email phone avatarUrl role' },
      })
      .lean();

    emitTaskUpdate(completedTask);

    let ratingSummary = null;
    if (createdReview && completedTask.assignedTo) {
      ratingSummary = await getWorkerRatingSummary(completedTask.assignedTo);
      emitToUser(completedTask.assignedTo.toString(), 'worker:rating-updated', {
        workerId: completedTask.assignedTo.toString(),
        summary: ratingSummary,
      });
    }

    return res.json({
      success: true,
      message: 'Job Successfully Completed!',
      task: { ...populatedTask, review: createdReview || null },
      review: createdReview || null,
      ...(ratingSummary ? { ratingSummary } : {}),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: 'A review has already been submitted for this task.' });
    }
    console.error('Error completing task with review:', error);
    return res.status(500).json({ message: 'Server error while completing task.' });
  }
};

/**
 * POST /api/worker/jobs/:taskId/otp/retry-email
 * Retries sending the SAME active (unexpired, unused) OTP to the Requester's registered email
 * without generating a new OTP or creating duplicate in-app notifications.
 */
export const retryOtpEmail = async (req, res) => {
  try {
    const ctx = await requireAssignedWorkerTask(
      req,
      res,
      '+verification.startOtpHash +verification.completionOtpHash'
    );
    if (!ctx) return;
    const { worker, task } = ctx;

    const v = task.verification || {};
    let stage = null;
    let activeHash = null;
    let expiresAt = null;

    if (v.stage === 'START_OTP_PENDING') {
      stage = 'start';
      activeHash = v.startOtpHash;
      expiresAt = v.startOtpExpiresAt;
    } else if (v.stage === 'COMPLETION_OTP_PENDING') {
      stage = 'completion';
      activeHash = v.completionOtpHash;
      expiresAt = v.completionOtpExpiresAt;
    } else {
      return res.status(409).json({ message: 'No pending OTP verification found for this task.' });
    }

    const now = new Date();
    if (!activeHash || !expiresAt || new Date(expiresAt).getTime() <= now.getTime()) {
      return res.status(400).json({ message: 'This OTP has expired. Please request a new OTP.' });
    }

    const notif = await Notification.findOne({
      relatedTask: task._id,
      user: task.postedBy,
      otpStage: stage,
      otpCiphertext: { $ne: null },
      otpExpiresAt: { $gt: now },
    })
      .select('+otpCiphertext')
      .sort({ createdAt: -1 });

    const activeOtp = notif ? decryptOtpFromNotification(notif.otpCiphertext) : null;
    if (!activeOtp) {
      return res.status(400).json({
        message: 'Active OTP could not be retrieved for email retry. Please request a new OTP.',
      });
    }

    const requester = await User.findById(task.postedBy).select('name email').lean();
    if (!requester?.email) {
      return res.status(400).json({ message: 'Customer does not have a registered email address.' });
    }

    try {
      await sendJobVerificationOtpEmail({
        requesterEmail: requester.email,
        requesterName: requester.name,
        workerName: worker.name,
        taskTitle: task.title,
        stage,
        otp: activeOtp,
      });
    } catch (mailErr) {
      const errMsg = mailErr.message || 'Email delivery failed.';
      console.error('Retry OTP email failed:', errMsg);
      const errField = stage === 'start' ? 'verification.startOtpEmailError' : 'verification.completionOtpEmailError';
      await Task.updateOne({ _id: task._id }, { $set: { [errField]: errMsg } });
      return res.status(502).json({
        success: false,
        emailSent: false,
        message: 'Email delivery failed again. The customer can still view the OTP in their HireHelper notifications.',
      });
    }

    const sentField = stage === 'start' ? 'verification.startOtpEmailSent' : 'verification.completionOtpEmailSent';
    const errField = stage === 'start' ? 'verification.startOtpEmailError' : 'verification.completionOtpEmailError';
    await Task.updateOne({ _id: task._id }, { $set: { [sentField]: true, [errField]: '' } });

    const refreshed = await Task.findById(task._id).lean();
    emitTaskUpdate(refreshed);

    return res.json({
      success: true,
      emailSent: true,
      message: 'Verification OTP has been sent to the customer through HireHelper notification and registered email.',
    });
  } catch (error) {
    console.error('Error retrying OTP email:', error);
    return res.status(500).json({ message: 'Server error while retrying OTP email.' });
  }
};

