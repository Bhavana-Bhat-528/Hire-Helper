import mongoose from 'mongoose';

const transform = (doc, ret) => {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  return ret;
};

const auditLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Snapshot of the admin's name, so the log still reads well if the account changes
    adminName: { type: String, default: '' },
    action: {
      type: String,
      required: true,
      enum: [
        'SUSPENDED_USER',
        'REACTIVATED_USER',
        'VERIFIED_USER',
        'DELETED_USER',
        'CLOSED_TASK',
        'REMOVED_TASK',
        'SENT_ANNOUNCEMENT',
      ],
    },
    targetType: { type: String, required: true, enum: ['user', 'task', 'announcement'] },
    targetId: { type: mongoose.Schema.Types.ObjectId, default: null },
    // Snapshot of the target's name or title, so it survives deletion
    targetLabel: { type: String, default: '' },
    details: { type: String, default: '' },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true, transform },
    toObject: { virtuals: true, transform },
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });

export default mongoose.model('AuditLog', auditLogSchema);
