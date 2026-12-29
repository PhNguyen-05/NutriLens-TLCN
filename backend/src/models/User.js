const mongoose = require('mongoose');

const { Schema } = mongoose;

const userSchema = new Schema(
  {
    
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      
      required: function () {
        return this.authProvider === 'local';
      },
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },

   
    fullName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, default: null },
    gender: {
      type: String,
      enum: ['male', 'female', 'other', null],
      default: null,
    },
    phone: { type: String, default: null },
    avatarUrl: { type: String, default: null },

    
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'locked'],
      default: 'pending', 
    },
    lockReason: { type: String, default: null }, 
    adminLockUntil: { type: Date, default: null },
    adminLockDurationDays: { type: Number, enum: [0, 7, 14, null], default: null },
    adminLockNote: { type: String, default: null, trim: true },
    healthDisclaimerAccepted: { type: Boolean, default: false },


    loginAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null }, 

    
    refreshTokens: [
      {
        tokenHash: { type: String, required: true },
        createdAt: { type: Date, default: Date.now },
        expiresAt: { type: Date, required: true },
      },
    ],
  },
  { timestamps: true } 
);



module.exports = mongoose.model('User', userSchema);