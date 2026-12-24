const mongoose = require('mongoose');
const { BUG_TYPE_KEYS } = require('../constants/bugTypes');

const submissionSchema = new mongoose.Schema(
  {
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assignment',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    fileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    source: {
      type: String,
      required: true,
    },
    // Set to true only when faculty explicitly grants a retake; reset once generated
    retakeAllowed: {
      type: Boolean,
      default: false,
    },
    // Optional faculty-enforced bug type for a retake (hidden from student responses)
    forcedBugType: {
      type: String,
      enum: [...BUG_TYPE_KEYS, null],
      default: null,
      select: false,
    },
  },
  { timestamps: true }
);

submissionSchema.index({ assignmentId: 1, studentId: 1 });

module.exports = mongoose.model('Submission', submissionSchema);
