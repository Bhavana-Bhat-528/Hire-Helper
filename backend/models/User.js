import mongoose from "mongoose";

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  delete ret.passwordHash;
  delete ret.otp;
  delete ret.otpExpiry;
  delete ret.otpAttempts;
  return ret;
};

const portfolioImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false },
);

const workerProfileSchema = new mongoose.Schema(
  {
    professionalTitle: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },
    bio: { type: String, trim: true, maxlength: 1000, default: "" },
    skills: {
      type: [String],
      default: [],
      validate: [
        (items) => items.length <= 7,
        "A maximum of 7 skills is allowed.",
      ],
    },
    experienceYears: { type: Number, min: 0, max: 60, default: 0 },
    city: { type: String, trim: true, maxlength: 80, default: "" },
    state: { type: String, trim: true, maxlength: 80, default: "" },
    serviceAreas: {
      type: [String],
      default: [],
      validate: [
        (items) => items.length <= 20,
        "A maximum of 20 service areas is allowed.",
      ],
    },
    startingRate: { type: Number, min: 0, max: 1000000, default: null },
    rateType: {
      type: String,
      enum: ["hourly", "per_service", ""],
      default: "",
    },
    languages: {
      type: [String],
      default: [],
      validate: [
        (items) => items.length <= 20,
        "A maximum of 20 languages is allowed.",
      ],
    },
    isAvailable: { type: Boolean, default: true },
    availability: {
      type: [
        {
          day: { type: Number, min: 0, max: 6, required: true },
          enabled: { type: Boolean, default: true },
          start: {
            type: String,
            match: /^([01]\d|2[0-3]):[0-5]\d$/,
            default: "09:00",
          },
          end: {
            type: String,
            match: /^([01]\d|2[0-3]):[0-5]\d$/,
            default: "18:00",
          },
        },
      ],
      default: () =>
        Array.from({ length: 7 }, (_, day) => ({
          day,
          enabled: day >= 1 && day <= 6,
          start: day === 6 ? "10:00" : "09:00",
          end: day === 6 ? "14:00" : "18:00",
        })),
    },
    portfolio: {
      type: [portfolioImageSchema],
      default: [],
      validate: [
        (items) => items.length <= 6,
        "A maximum of 6 portfolio images is allowed.",
      ],
    },
  },
  { _id: false },
);

const notificationPreferencesSchema = new mongoose.Schema(
  {
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
  },
  { _id: false },
);

const notificationsSettingsSchema = new mongoose.Schema(
  {
    directJobRequests: { type: Boolean, default: true },
    applicationUpdates: { type: Boolean, default: true },
    taskReminders: { type: Boolean, default: false },
    inApp: { type: Boolean, default: true },
    email: { type: Boolean, default: true },
  },
  { _id: false },
);

const jobPreferencesSettingsSchema = new mongoose.Schema(
  {
    preferredCategories: { type: [String], default: [] },
    preferredLocations: { type: [String], default: [] },
    minimumBudget: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const privacySettingsSchema = new mongoose.Schema(
  {
    profileVisibility: {
      type: String,
      enum: ["public", "private"],
      default: "public",
    },
  },
  { _id: false },
);

const appearanceSettingsSchema = new mongoose.Schema(
  {
    theme: {
      type: String,
      enum: ["light", "dark", "system"],
      default: "system",
    },
  },
  { _id: false },
);

const workerSettingsSchema = new mongoose.Schema(
  {
    notifications: {
      type: notificationsSettingsSchema,
      default: () => ({}),
    },
    jobPreferences: {
      type: jobPreferencesSettingsSchema,
      default: () => ({}),
    },
    privacy: {
      type: privacySettingsSchema,
      default: () => ({}),
    },
    appearance: {
      type: appearanceSettingsSchema,
      default: () => ({}),
    },
  },
  { _id: false },
);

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
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"],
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
        message: "Please provide a valid phone number",
      },
    },
    location: {
      type: String,
      trim: true,
      maxlength: 120,
      default: "",
    },
    avatarUrl: {
      type: String,
      default: "",
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      required: true,
      default: "jobseeker",
      enum: {
        values: ["jobseeker", "business", "admin"],
        message: "{VALUE} is not a valid role",
      },
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isSuspended: {
      type: Boolean,
      default: false,
    },
    suspendedReason: {
      type: String,
      default: "",
    },
    suspendedAt: {
      type: Date,
      default: null,
    },
    workerProfile: {
      type: workerProfileSchema,
      default: () => ({}),
    },
    workerSettings: {
      type: workerSettingsSchema,
      default: () => ({}),
    },
    notificationPreferences: {
      type: notificationPreferencesSchema,
      default: () => ({ inApp: true, email: true }),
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
    otpAttempts: {
      type: Number,
      default: 0,
      select: false,
    },
    scheduleLockToken: {
      type: String,
      select: false,
    },
    scheduleLockUntil: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform },
    toObject: { virtuals: true, transform },
  },
);

// Filter users by role and verification
userSchema.index({ role: 1, isVerified: 1 });

userSchema.virtual("tasksPosted", {
  ref: "Task",
  localField: "_id",
  foreignField: "postedBy",
});

userSchema.virtual("requestsMade", {
  ref: "Request",
  localField: "_id",
  foreignField: "applicant",
});

export default mongoose.model("User", userSchema);
