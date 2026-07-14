const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true,
    trim: true 
  },
  description: { 
    type: String, 
    required: true 
  },
  category: {
    type: String,
    enum: ['boarding', 'grooming', 'vaccine', 'addon'],
    required: true
  },
  // ราคาตามประเภทสัตว์
  pricing: {
    cat: {
      daily: { type: Number, default: 0 },
      weekly: { type: Number, default: 0 },
      monthly: { type: Number, default: 0 }
    },
    dog: {
      daily: { type: Number, default: 0 },
      weekly: { type: Number, default: 0 },
      monthly: { type: Number, default: 0 }
    }
  },
  // สำหรับบริการเสริม (grooming, vaccine)
  price: { type: Number },
  
  isActive: { 
    type: Boolean, 
    default: true 
  },
  image: { type: String }, // Base64 or URL
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
});

serviceSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Service', serviceSchema);
