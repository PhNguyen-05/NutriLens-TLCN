const mongoose = require('mongoose');


const mealLogSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

   
    date: {
      type: String, 
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },

   
    mealType: {
      type: String,
      enum: ['breakfast', 'lunch', 'dinner', 'snack'],
      default: 'lunch',
    },

    
    foodSlug: { type: String, required: true },
    foodName: { type: String, required: true },

    
    confidence: { type: Number, default: null },

    imageUrl: { type: String, default: null },

 
    nutrition: {
      servingSize: { type: Number }, // gram / khẩu phần
      calories:    { type: Number }, // kcal / khẩu phần
      protein:     { type: Number }, // g
      fat:         { type: Number }, // g
      carbs:       { type: Number }, // g
      fiber:       { type: Number },
      sodium:      { type: Number },
    },
  },
  { timestamps: true }
);

// Index để truy vấn nhanh lịch sử theo user + ngày
mealLogSchema.index({ userId: 1, date: -1 });

module.exports = mongoose.model('MealLog', mealLogSchema);
