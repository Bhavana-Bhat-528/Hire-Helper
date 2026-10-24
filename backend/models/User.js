import mongoose from 'mongoose';

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  delete ret.otp;
  return ret;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      validate: {
        validator: function (v) {
          if (v === null || v === undefined) return true;
          return /^\+?[1-9]\d{7,14}$/.test(v);
        },
        message: 'Please provide a valid phone number',
      },
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      required: true,
      default: 'jobseeker',
      enum: {
        values: ['jobseeker', 'business'],
        message: '{VALUE} is not a valid role',
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    otp: {
      type: String,
      default: null,
      select: false,
    },
    otpExpiry: {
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

// Filter users by role and verification
userSchema.index({ role: 1, isVerified: 1 });

userSchema.virtual('tasksPosted', {
  ref: 'Task',
  localField: '_id',
  foreignField: 'postedBy',
});

userSchema.virtual('requestsMade', {
  ref: 'Request',
  localField: '_id',
  foreignField: 'applicant',
});

export default mongoose.model('User', userSchema);
