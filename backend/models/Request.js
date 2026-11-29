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

const requestSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
    },
    applicant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    coverMessage: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    responseMessage: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    proposedPrice: {
      type: Number,
      min: [0, 'Proposed price cannot be negative'],
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'accepted', 'rejected'],
        message: '{VALUE} is not a valid request status',
      },
      default: 'pending',
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    // Discriminator: distinguishes direct customer invitations from worker-initiated applications.
    // 'direct_invitation' = requester sent request to a specific worker.
    // 'worker_application' = worker applied to an open task.
    // Older records without this field are treated as 'worker_application' (backward compatible).
    requestType: {
      type: String,
      enum: ['direct_invitation', 'worker_application'],
      default: 'worker_application',
    },
    agreedTerms: {
      type: agreedTermsSchema,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform },
    toObject: { virtuals: true, transform },
  }
);

// If status was modified and is 'accepted' or 'rejected', set respondedAt = new Date()
requestSchema.pre('save', function () {
  if (this.isModified('status') && (this.status === 'accepted' || this.status === 'rejected')) {
    this.respondedAt = new Date();
  }
});

const requestQueryHook = function () {
  const update = this.getUpdate();
  if (update) {
    const status = update.$set?.status ?? update.status;
    if (status === 'accepted' || status === 'rejected') {
      if (update.$set && update.$set.status !== undefined) {
        update.$set.respondedAt = new Date();
      } else if (update.status !== undefined) {
        update.respondedAt = new Date();
      } else {
        if (!update.$set) update.$set = {};
        update.$set.respondedAt = new Date();
      }
    }
  }
};

requestSchema.pre('findOneAndUpdate', requestQueryHook);
requestSchema.pre('updateOne', requestQueryHook);
requestSchema.pre('updateMany', requestQueryHook);

// Prevent an applicant from applying to the same task twice
requestSchema.index({ task: 1, applicant: 1 }, { unique: true });

export default mongoose.model('Request', requestSchema);
