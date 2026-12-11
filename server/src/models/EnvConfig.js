import mongoose from 'mongoose';

const configEntrySchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    value: { type: String, default: '' },
  },
  { _id: false }
);

const envConfigSchema = new mongoose.Schema(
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
      trim: true,
      lowercase: true,
    },
    entries: {
      type: [configEntrySchema],
      default: [],
    },
    currentVersion: {
      type: Number,
      default: 1,
      min: 1,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

envConfigSchema.index({ projectId: 1, environment: 1 }, { unique: true });

export const EnvConfig = mongoose.model('EnvConfig', envConfigSchema);
