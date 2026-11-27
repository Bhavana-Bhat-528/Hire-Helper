import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { emitToUser } from '../socket.js';
import sendEmail from '../utils/sendEmail.js';
import { encryptOtpForNotification } from '../utils/jobOtp.js';

/**
 * Generates responsive, branded HTML email for Hire-Helper notifications.
 */
function generateEmailHtml({ recipientName, recipientRole, message, taskTitle, type, actionUrl }) {
  const brandGreen = '#1b4332';
  const brandDark = '#081c15';
  const surfaceBg = '#ffffff';
  const pageBg = '#f7f6f2';
  const textColor = '#2d3748';
  const mutedColor = '#718096';

  const typeTitles = {
    REQUEST_RECEIVED: recipientRole === 'jobseeker' ? 'New Service Request from Client' : 'New Offer from Service Provider',
    REQUEST_ACCEPTED: 'Request Accepted',
    REQUEST_REJECTED: 'Request Update',
    TASK_COMPLETED: 'Task Completed',
    APPLICATION_RECEIVED: 'New Offer Received',
  };

  const bannerTitle = typeTitles[type] || 'Hire-Helper Notification';
  const buttonLabel = recipientRole === 'jobseeker' ? 'Open Provider Portal' : 'View in Hire-Helper';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${bannerTitle}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: ${pageBg};
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: ${textColor};
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      background-color: ${pageBg};
      padding: 36px 12px;
    }
    .container {
      max-width: 580px;
      margin: 0 auto;
      background: ${surfaceBg};
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 12px rgba(0,0,0,0.04);
    }
    .header {
      background: ${brandGreen};
      padding: 24px 32px;
      color: #ffffff;
    }
    .brand-name {
      font-size: 20px;
      font-weight: 700;
      letter-spacing: -0.02em;
      margin: 0;
      color: #ffffff;
    }
    .brand-tagline {
      font-size: 11px;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #d8f3dc;
      margin-top: 2px;
    }
    .body-content {
      padding: 32px;
    }
    .greeting {
      font-size: 16px;
      font-weight: 600;
      margin-top: 0;
      margin-bottom: 16px;
      color: ${brandDark};
    }
    .message-box {
      background: #f8fafc;
      border-left: 4px solid ${brandGreen};
      padding: 16px 20px;
      border-radius: 6px;
      font-size: 15px;
      line-height: 1.6;
      margin: 20px 0;
      color: #1a202c;
    }
    .task-badge {
      display: inline-block;
      font-weight: 600;
      font-size: 13px;
      color: ${brandGreen};
      background: #eaf5ee;
      padding: 4px 10px;
      border-radius: 6px;
      margin-bottom: 8px;
    }
    .cta-container {
      margin: 28px 0 16px;
      text-align: center;
    }
    .cta-button {
      background-color: ${brandGreen};
      color: #ffffff !important;
      display: inline-block;
      padding: 12px 28px;
      border-radius: 8px;
      font-weight: 600;
      font-size: 14px;
      text-decoration: none;
      box-shadow: 0 2px 6px rgba(27,67,50,0.25);
    }
    .footer {
      border-top: 1px solid #edf2f7;
      padding: 20px 32px;
      background: #fafaf9;
      font-size: 12px;
      color: ${mutedColor};
      text-align: center;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <h1 class="brand-name">Hire-Helper</h1>
        <div class="brand-tagline">Everyday Services Solved</div>
      </div>
      <div class="body-content">
        <h2 class="greeting">Hello ${recipientName || 'there'},</h2>
        ${taskTitle ? `<div class="task-badge">Task: ${taskTitle}</div>` : ''}
        <div class="message-box">
          ${message}
        </div>
        <p style="font-size: 14px; color: ${mutedColor}; line-height: 1.5;">
          ${recipientRole === 'jobseeker'
            ? 'Open your Service Provider portal to review the job requirements, accept or decline the request, and manage your schedule.'
            : 'Log in to your Hire-Helper portal to review full details, respond to messages, or check current task progress.'}
        </p>
        <div class="cta-container">
          <a href="${actionUrl || 'http://localhost:5173/login'}" class="cta-button" target="_blank">
            ${buttonLabel}
          </a>
        </div>
      </div>
      <div class="footer">
        You received this notification because your Hire-Helper account notification preferences have email alerts enabled.<br>
        You can adjust your notification settings anytime in your account Settings.
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Dispatches a notification across configured channels (in-app and email)
 * strictly adhering to recipient's notification preferences.
 *
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.recipientId - Recipient user/worker ID
 * @param {string|mongoose.Types.ObjectId|Object} [params.relatedTask] - Related Task document or ID
 * @param {string|mongoose.Types.ObjectId|Object} [params.relatedRequest] - Related Request document or ID
 * @param {string} params.type - Notification type enum
 * @param {string} params.message - Human readable notification message
 * @param {string} [params.title] - Optional title for email subject
 * @param {string} [params.taskTitle] - Optional explicit task title
 * @param {string} [params.actionUrl] - Optional URL link for email CTA button
 * @param {Object} [params.session] - Optional mongoose session for transactions
 * @returns {Promise<{notification: Object|null, inAppSent: boolean, emailSent: boolean}>}
 */
export async function dispatchNotification({
  recipientId,
  relatedTask,
  relatedRequest,
  type,
  message,
  title,
  taskTitle,
  actionUrl,
  session,
  otpCode = null,
  otpStage = null,
  otpExpiresAt = null,
  skipEmail = false,
}) {
  if (!recipientId) return { notification: null, inAppSent: false, emailSent: false };

  try {
    const recipient = await User.findById(recipientId).select(
      'name email role notificationPreferences workerSettings'
    );
    if (!recipient) {
      return { notification: null, inAppSent: false, emailSent: false };
    }

    // Determine preference flags with backward-compatible default = true
    const userPrefs = recipient.notificationPreferences;
    const workerPrefs = recipient.workerSettings?.notifications;

    const inAppEnabled =
      recipient.role === 'jobseeker'
        ? (workerPrefs?.inApp !== undefined ? Boolean(workerPrefs.inApp) : userPrefs?.inApp !== false)
        : userPrefs?.inApp !== false;

    const emailEnabled =
      recipient.role === 'jobseeker'
        ? (workerPrefs?.email !== undefined ? Boolean(workerPrefs.email) : userPrefs?.email !== false)
        : userPrefs?.email !== false;

    let notificationRecord = null;
    let inAppSent = false;
    let emailSent = false;

    const taskId = relatedTask?._id ? relatedTask._id : relatedTask;
    const requestId = relatedRequest?._id ? relatedRequest._id : relatedRequest;
    const resolvedTaskTitle = taskTitle || relatedTask?.title || '';

    const clientPort = process.env.CLIENT_URL || '5173';
    const clientBase = clientPort.startsWith('http')
      ? clientPort
      : `http://localhost:${clientPort}`;

    const defaultActionUrl = recipient.role === 'jobseeker'
      ? `${clientBase}/worker/requests`
      : `${clientBase}/user/requests`;

    const finalActionUrl = actionUrl || defaultActionUrl;

    // 1. In-App Notification Delivery
    if (inAppEnabled) {
      try {
        const filter = {
          user: recipient._id,
          type,
        };
        if (taskId) filter.relatedTask = taskId;
        if (requestId) filter.relatedRequest = requestId;

        const encryptedOtp = otpCode ? encryptOtpForNotification(otpCode) : null;
        if (taskId && requestId && !encryptedOtp) {
          // Idempotent upsert to avoid duplicate notifications on repeated actions
          notificationRecord = await Notification.findOneAndUpdate(
            filter,
            {
              $setOnInsert: {
                ...filter,
                message,
                isRead: false,
              },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, ...(session ? { session } : {}) }
          );
        } else {
          const createData = {
            user: recipient._id,
            type,
            message,
            ...(taskId ? { relatedTask: taskId } : {}),
            ...(requestId ? { relatedRequest: requestId } : {}),
            ...(encryptedOtp ? { otpCiphertext: encryptedOtp, otpStage, otpExpiresAt } : {}),
          };
          if (session) {
            const [created] = await Notification.create([createData], { session });
            notificationRecord = created;
          } else {
            notificationRecord = await Notification.create(createData);
          }
        }

        inAppSent = Boolean(notificationRecord);

        // Socket real-time broadcast (scoped strictly to recipient's private user room)
        try {
          const serialized = notificationRecord?.toJSON ? notificationRecord.toJSON() : { ...notificationRecord };
          delete serialized.otpCiphertext;
          if (otpCode) {
            serialized.otpCode = otpCode;
          }
          emitToUser(recipient._id.toString(), 'notification:new', {
            notification: serialized,
            type,
            taskId: taskId ? taskId.toString() : undefined,
            requestId: requestId ? requestId.toString() : undefined,
          });
        } catch (socketError) {
          console.warn('Socket emission failed during dispatchNotification:', socketError.message);
        }
      } catch (inAppErr) {
        console.error('Error creating in-app notification:', inAppErr);
        if (session) throw inAppErr; // rethrow if part of a DB transaction
      }
    }

    // 2. Email Notification Delivery
    if (emailEnabled && !skipEmail && recipient.email) {
      try {
        const subject = title || `Hire-Helper: ${message.slice(0, 60)}...`;
        const html = generateEmailHtml({
          recipientName: recipient.name,
          recipientRole: recipient.role,
          message,
          taskTitle: resolvedTaskTitle,
          type,
          actionUrl: finalActionUrl,
        });

        await sendEmail({
          to: recipient.email,
          subject,
          text: `Hello ${recipient.name},\n\n${message}\n\nTask: ${resolvedTaskTitle || 'Service Request'}\n\nBest regards,\nHire-Helper Team`,
          html,
        });
        emailSent = true;
      } catch (emailErr) {
        // Crucial requirement: Email failure MUST NOT break in-app notifications or caller flow
        console.error(`Email delivery failed to ${recipient.email}:`, emailErr.message);
      }
    }

    return { notification: notificationRecord, inAppSent, emailSent };
  } catch (error) {
    console.error('Unhandled error in dispatchNotification:', error);
    if (session) throw error;
    return { notification: null, inAppSent: false, emailSent: false };
  }
}
