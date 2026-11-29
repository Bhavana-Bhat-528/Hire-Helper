import mongoose from 'mongoose';

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  return ret;
};

const agreedTermsSchema = new mongoose.Schema(
  {
    title: { type: String, trim: true },
    description: { type: String, trim: true },
    category: { type: String, trim: true },
    agreedCost: { type: Number },
    location: { type: String, trim: true },
    serviceDate: { type: Date },
    serviceTime: { type: String, trim: true },
    snapshotAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      enum: {
        values: [
          'Plumbing',
          'Electrical',
          'Cleaning',
          'Tutoring',
          'Delivery',
          'Design',
          'Other',
        ],
        message: '{VALUE} is not a valid category',
      },
    },
    budget: {
      type: Number,
      required: true,
      min: [0, 'Budget must be at least 0'],
    },
    deadline: {
      type: Date,
      required: true,
    },
    location: {
      type: String,
      trim: true,
      default: '',
    },
    serviceTime: {
      type: String,
      trim: true,
      default: '',
    },
    agreedTerms: {
      type: agreedTermsSchema,
      default: null,
    },
    imageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['Open', 'Assigned', 'In Progress', 'Awaiting Review', 'Completed', 'Closed'],
        message: '{VALUE} is not a valid task status',
      },
      default: 'Open',
    },
    verification: {
      stage: {
        type: String,
        enum: [
          'NOT_STARTED',
          'START_OTP_PENDING',
          'IN_PROGRESS',
          'COMPLETION_OTP_PENDING',
          'AWAITING_REVIEW',
          'COMPLETED',
        ],
        default: 'NOT_STARTED',
      },
      startOtpHash: { type: String, default: null, select: false },
      startOtpIssuedAt: { type: Date, default: null },
      startOtpExpiresAt: { type: Date, default: null },
      startOtpAttempts: { type: Number, default: 0, select: false },
      startOtpEmailSent: { type: Boolean, default: false },
      startOtpEmailError: { type: String, default: '' },
      startVerifiedAt: { type: Date, default: null },
      completionOtpHash: { type: String, default: null, select: false },
      completionOtpIssuedAt: { type: Date, default: null },
      completionOtpExpiresAt: { type: Date, default: null },
      completionOtpAttempts: { type: Number, default: 0, select: false },
      completionOtpEmailSent: { type: Boolean, default: false },
      completionOtpEmailError: { type: String, default: '' },
      completionVerifiedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
      reviewSubmitted: { type: Boolean, default: false },
      reviewSkipped: { type: Boolean, default: false },
    },
    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    // Optional scheduling fields – populated when a specific appointment time is booked.
    // These are distinct from `deadline` which is the task due date, NOT the appointment time.
    scheduledStart: {
      type: Date,
      default: null,
    },
    scheduledEnd: {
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

// Pre-save hook: validate deadline is strictly in the future on creation or deadline change
taskSchema.pre('save', function () {
  if (
    (this.isNew || this.isModified('deadline')) &&
    this.deadline &&
    new Date(this.deadline).getTime() <= Date.now()
  ) {
    throw new Error('Deadline must be in the future');
  }
});

// Query pre-hook for updates
const taskQueryHook = function () {
  const update = this.getUpdate();
  if (update) {
    const deadline = update.$set?.deadline ?? update.deadline;
    if (deadline !== undefined && new Date(deadline).getTime() <= Date.now()) {
      throw new Error('Deadline must be in the future');
    }
  }
};

taskSchema.pre('findOneAndUpdate', taskQueryHook);
taskSchema.pre('updateOne', taskQueryHook);
taskSchema.pre('updateMany', taskQueryHook);

// Browse tasks by category + status, newest first
taskSchema.index({ category: 1, status: 1, createdAt: -1 });

// Tasks posted by a user, filtered by status
taskSchema.index({ postedBy: 1, status: 1 });

taskSchema.virtual('applicants', {
  ref: 'Request',
  localField: '_id',
  foreignField: 'task',
});

export default mongoose.model('Task', taskSchema);
