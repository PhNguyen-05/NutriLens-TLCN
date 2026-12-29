const mongoose = require('mongoose');


const exerciseSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    isCustom: {
      type: Boolean,
      default: false,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      lowercase: true,
    },
    category: {
      type: String,
      enum: ['cardio', 'strength', 'sports', 'flexibility', 'other'],
      default: 'cardio',
      index: true,
    },
    categoryName: {
      type: String,
      default: 'Cardio & Vận động',
    },
    met: {
      type: Number,
      required: true,
      min: 0.1,
      max: 30,
    },
    intensity: {
      type: String,
      enum: ['Nhẹ', 'Trung bình', 'Cao'],
      default: 'Trung bình',
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    icon: {
      type: String,
      default: 'bi-activity',
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    youtubeUrl: {
      type: String,
      trim: true,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    defaultDurationMinutes: {
      type: Number,
      default: 30,
      min: 1,
      max: 720,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Exercise', exerciseSchema);
