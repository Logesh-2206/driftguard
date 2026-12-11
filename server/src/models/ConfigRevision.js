import mongoose from 'mongoose';

const revisionEntrySchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    value: { type: String, default: '' },
  },
  { _id: false }
);

const revisionChangeSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    action: {
      type: String,
      enum: ['added', 'updated', 'removed'],
      required: true,
    },
    previousValue: { type: String, default: '' },
    nextValue: { type: String, default: '' },
  },
  { _id: false }
);

const configRevisionSchema = new mongoose.Schema(
  {
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    environment: {
      type: String,
      required: true,
      lowercase: true,
    },
    version: {
      type: Number,
      required: true,
      min: 1,
    },
    entries: {
      type: [revisionEntrySchema],
      default: [],
    },
    changes: {
      type: [revisionChangeSchema],
      default: [],
    },
    note: {
      type: String,
      default: '',
      maxlength: 200,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

configRevisionSchema.index({ projectId: 1, environment: 1, version: -1 }, { unique: true });

export const ConfigRevision = mongoose.model('ConfigRevision', configRevisionSchema);
