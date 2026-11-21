import User from '../../models/User.js';
import Notification from '../../models/Notification.js';
import Announcement from '../../models/Announcement.js';
import { handle, logAction } from '../../utils/adminHelpers.js';
import { emitToUser } from '../../socket.js';

const AUDIENCES = ['all', 'jobseeker', 'business'];

// Who receives it: active (not suspended) jobseekers and/or businesses. Admins never do.
const audienceFilter = (audience) => ({
  role: audience === 'all' ? { $in: ['jobseeker', 'business'] } : audience,
  isSuspended: { $ne: true },
});

// GET /api/admin/announcements/audience-count?audience=all  ->  "Will be sent to about N people"
export const getAudienceCount = handle(async (req, res) => {
  const audience = AUDIENCES.includes(req.query.audience) ? req.query.audience : 'all';
  const count = await User.countDocuments(audienceFilter(audience));
  res.json({ success: true, audience, count });
});

// GET /api/admin/announcements  ->  "Sent announcements" list
export const listAnnouncements = handle(async (req, res) => {
  const announcements = await Announcement.find().sort({ createdAt: -1 }).limit(20);
  res.json({ success: true, announcements });
});

// POST /api/admin/announcements   body: { audience, title, message }
export const sendAnnouncement = handle(async (req, res) => {
  const { audience } = req.body;
  const title = String(req.body.title || '').trim();
  const message = String(req.body.message || '').trim();

  if (!AUDIENCES.includes(audience)) {
    return res.status(400).json({ message: 'Choose who should receive it.' });
  }
  if (!title || title.length > 80) {
    return res.status(400).json({ message: 'Title is required (max 80 characters).' });
  }
  if (!message || message.length > 280) {
    return res.status(400).json({ message: 'Message is required (max 280 characters).' });
  }

  const recipients = await User.find(audienceFilter(audience)).select('_id').lean();
  if (recipients.length === 0) {
    return res.status(400).json({ message: 'No users match that audience.' });
  }

  const announcement = await Announcement.create({
    title, message, audience, recipients: recipients.length, sentBy: req.user._id,
  });

  // Shows up in each person's existing notification bell as a GENERAL notification
  const text = `${title}: ${message}`;
  for (let i = 0; i < recipients.length; i += 500) {
    const batch = recipients
      .slice(i, i + 500)
      .map((u) => ({ user: u._id, type: 'GENERAL', message: text }));
    await Notification.insertMany(batch);
  }

  // Tell anyone who is online right now, so their bell updates without waiting for a refresh
  recipients.forEach((u) => emitToUser(u._id.toString(), 'notification:new', { type: 'ANNOUNCEMENT' }));

  await logAction(req, {
    action: 'SENT_ANNOUNCEMENT', targetType: 'announcement', targetId: announcement._id,
    targetLabel: title, details: `${recipients.length} recipients`,
  });
  return res.status(201).json({ success: true, announcement });
});
