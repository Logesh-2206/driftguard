import mongoose from 'mongoose';

export const SCHEMA_TYPES = ['string', 'number', 'boolean', 'url', 'json'];

const schemaKeySubdocument = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: SCHEMA_TYPES,
      default: 'string',
    },
    required: {
      type: Boolean,
      default: true,
    },
    isSecret: {
      type: Boolean,
      default: false,
    },
    description: {
      type: String,
      default: '',
      maxlength: 240,
    },
    defaultValue: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 60,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      default: '',
      maxlength: 300,
    },
    environments: {
      type: [String],
      default: ['development', 'staging', 'production'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1 && arr.length <= 6,
        message: 'A project must have between 1 and 6 environments.',
      },
    },
    schemaKeys: {
      type: [schemaKeySubdocument],
      default: [],
    },
  },
  { timestamps: true }
);

projectSchema.index({ ownerId: 1, slug: 1 }, { unique: true });

export const Project = mongoose.model('Project', projectSchema);
