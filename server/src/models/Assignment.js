const mongoose = require('mongoose');
const { BUG_TYPE_KEYS, DEFAULT_ALLOWED_BUG_TYPES } = require('../constants/bugTypes');

const assignmentSchema = new mongoose.Schema(
  {
    facultyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 120,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    joinCode: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    allowedBugTypes: {
      type: [String],
      enum: BUG_TYPE_KEYS,
      default: DEFAULT_ALLOWED_BUG_TYPES,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one bug type must be selected',
      },
    },
    allowFallback: {
      type: Boolean,
      default: true,
    },
    questionCount: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },
    studentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { timestamps: true }
);

assignmentSchema.index({ studentIds: 1 });

module.exports = mongoose.model('Assignment', assignmentSchema);
