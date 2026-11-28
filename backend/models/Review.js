import mongoose from 'mongoose';

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  return ret;
};

const reviewSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Task',
      required: true,
      unique: true,
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    worker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: [1, 'Rating must be at least 1 star'],
      max: [5, 'Rating cannot exceed 5 stars'],
      validate: {
        validator: Number.isInteger,
        message: 'Rating must be a whole number from 1 to 5',
      },
    },
    comment: {
      type: String,
      trim: true,
      maxlength: [1000, 'Review description must be 1000 characters or fewer'],
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform },
    toObject: { virtuals: true, transform },
  }
);

reviewSchema.index({ worker: 1, createdAt: -1 });
reviewSchema.index({ requester: 1, createdAt: -1 });

export default mongoose.model('Review', reviewSchema);

