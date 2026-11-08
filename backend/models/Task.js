import mongoose from 'mongoose';

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  return ret;
};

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
    imageUrl: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: {
        values: ['Open', 'In Progress', 'Completed', 'Closed'],
        message: '{VALUE} is not a valid task status',
      },
      default: 'Open',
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

// Pre-save hook: validate deadline is strictly in the future
taskSchema.pre('save', function () {
  if (this.deadline && new Date(this.deadline).getTime() <= Date.now()) {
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
