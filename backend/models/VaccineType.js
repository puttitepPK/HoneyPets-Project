const mongoose = require('mongoose');

const vaccineTypeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    enum: [200],
    default: 200,
    required: true
  },
  species: {
    type: String,
    enum: ['dog', 'cat', 'all'],
    default: 'all'
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true });

module.exports = mongoose.model('VaccineType', vaccineTypeSchema);
