const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    googleId: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
    },
    role: {
      type: String,
      enum: ['faculty', 'student'],
      required: true,
      default: 'student',
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    // Increment to immediately revoke all active JWTs for this user
    tokenVersion: {
      type: Number,
      default: 0,
    },
    // SHA-256 hash of single-use verification token (raw token is never stored)
    verificationTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    verificationExpiresAt: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
