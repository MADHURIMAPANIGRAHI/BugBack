const mongoose = require('mongoose');
const { BUG_TYPE_KEYS } = require('../constants/bugTypes');

const attemptSchema = new mongoose.Schema(
  {
    challengeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Challenge',
      required: true,
      unique: true,
    },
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
    chosenLine: {
      type: Number,
      default: null,
    },
    chosenType: {
      type: String,
      enum: [...BUG_TYPE_KEYS, null],
      default: null,
    },
    status: {
      type: String,
      enum: ['correct', 'wrong', 'skipped', 'timed_out', 'voided'],
      required: true,
    },
    score: {
      type: Number,
      min: 0,
      max: 100,
      required: true,
    },
    submittedAt: {
      type: Date,
      required: true,
    },
    unfairReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    reportedAt: {
      type: Date,
      default: null,
    },
    voidedAt: {
      type: Date,
      default: null,
    },
    voidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
);

attemptSchema.index({ assignmentId: 1, studentId: 1 });

module.exports = mongoose.model('Attempt', attemptSchema);
