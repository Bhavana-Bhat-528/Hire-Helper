import mongoose from 'mongoose';

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  return ret;
};

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    relatedTask: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
    },
    relatedRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Request',
      default: null,
    },
    type: {
      type: String,
      required: true,
      enum: {
        values: [
          'REQUEST_RECEIVED',
          'REQUEST_ACCEPTED',
          'REQUEST_REJECTED',
          'START_OTP_REQUESTED',
          'START_OTP_VERIFIED',
          'COMPLETION_OTP_REQUESTED',
          'COMPLETION_OTP_VERIFIED',
          'REVIEW_REQUESTED',
          'REVIEW_SUBMITTED',
          'TASK_COMPLETED',
          'GENERAL',
        ],
        message: '{VALUE} is not a valid notification type',
      },
    },
    otpCiphertext: {
      type: String,
      default: null,
      select: false,
    },
    otpStage: {
      type: String,
      enum: ['start', 'completion', null],
      default: null,
    },
    otpExpiresAt: {
      type: Date,
      default: null,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform },
    toObject: { virtuals: true, transform },
  }
);

// If isRead was modified and is now true and readAt is null, set readAt = new Date()
notificationSchema.pre('save', function () {
  if (this.isModified('isRead') && this.isRead === true && this.readAt === null) {
    this.readAt = new Date();
  }
});

const notificationQueryHook = function () {
  const update = this.getUpdate();
  if (update) {
    const isRead = update.$set?.isRead ?? update.isRead;
    const callerReadAt = update.$set?.readAt ?? update.readAt;

    if (isRead === true && callerReadAt === undefined) {
      if (update.$set && update.$set.isRead !== undefined) {
        update.$set.readAt = new Date();
      } else if (update.isRead !== undefined) {
        update.readAt = new Date();
      } else {
        if (!update.$set) update.$set = {};
        update.$set.readAt = new Date();
      }
    }
  }
};

notificationSchema.pre('findOneAndUpdate', notificationQueryHook);
notificationSchema.pre('updateOne', notificationQueryHook);
notificationSchema.pre('updateMany', notificationQueryHook);

// Fast unread feed per user
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

// TTL — auto-delete notifications after 90 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.model('Notification', notificationSchema);
