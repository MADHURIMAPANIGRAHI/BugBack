const mongoose = require('mongoose');
const { BUG_TYPE_KEYS } = require('../constants/bugTypes');

const challengeSchema = new mongoose.Schema(
  {
    submissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      required: true,
      index: true,
    },
    questionIndex: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },
    totalQuestions: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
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
    functionName: {
      type: String,
      required: true,
      trim: true,
    },
    mutatedFunction: {
      type: String,
      required: true,
    },
    startLine: {
      type: Number,
      required: true,
    },
    endLine: {
      type: Number,
      required: true,
    },
    // Answer fields stay hidden from normal queries so students never receive them
    answerLine: {
      type: Number,
      required: true,
      select: false,
    },
    answerType: {
      type: String,
      enum: BUG_TYPE_KEYS,
      required: true,
      select: false,
    },
    requestedType: {
      type: String,
      enum: [...BUG_TYPE_KEYS, null],
      default: null,
    },
    usedFallback: {
      type: Boolean,
      default: false,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

challengeSchema.index({ submissionId: 1, questionIndex: 1 }, { unique: true });

module.exports = mongoose.model('Challenge', challengeSchema);
