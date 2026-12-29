const mongoose = require('mongoose');

const { Schema } = mongoose;

const otpTokenSchema = new Schema({
  email: {
    type: String,
    required: true,
    lowercase: true,
    trim: true,
  },
  otpHash: {
    type: String,
    required: true, 
  },
  purpose: {
    type: String,
    enum: ['register', 'reset'], 
    required: true,
  },
  attempts: {
    type: Number,
    default: 0, 
  },
  resendCount: {
    type: Number,
    default: 0, 
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  expiresAt: {
    type: Date,
    required: true, 
  },
  windowExpiresAt: {
    type: Date,
    default: () => new Date(Date.now() + 15 * 60 * 1000), 
  },
  cleanUpAt: {
    type: Date,
    default: () => new Date(Date.now() + 15 * 60 * 1000), 
  },
});


otpTokenSchema.index({ cleanUpAt: 1 }, { expireAfterSeconds: 0 });


otpTokenSchema.index({ email: 1, purpose: 1 });

module.exports = mongoose.model('OtpToken', otpTokenSchema);
