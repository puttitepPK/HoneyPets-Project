const mongoose = require('mongoose');

const petZoneSchema = new mongoose.Schema({
  // ========== Zone Information ==========
  zoneName: {
    type: String,
    enum: ['Cat Zone', 'Small Dog Zone', 'Large Dog Zone'],
    required: true,
    unique: true,
    trim: true,
    index: true
  },
  
  // ========== Capacity Management ==========
  capacity: {
    type: Number,
    required: true,
    min: 1,
    default: 10
  },
  
  occupied: {
    type: Number,
    required: true,
    min: 0,
    default: 0
  },
  
  // ========== Zone Details ==========
  description: {
    type: String,
    trim: true
  },
  
  amenities: [{
    type: String
  }], // e.g., ["AC", "Heating", "Camera", "Quiet Area"]
  
  maxPetWeight: {
    type: Number,
    description: 'Maximum weight for pets in this zone (kg)'
  },
  
  minPetWeight: {
    type: Number,
    description: 'Minimum weight for pets in this zone (kg)'
  },
  
  // ========== Pricing ==========
  dailyRate: {
    type: Number,
    required: true,
    default: 300
  },
  
  weeklyRate: {
    type: Number
  },
  
  monthlyRate: {
    type: Number
  },
  
  // ========== Rules & Requirements ==========
  petTypes: {
    type: [String],
    enum: ['cat', 'dog'],
    required: true
  }, // which types can go in this zone
  
  vaccinationRequired: {
    type: Boolean,
    default: true
  },
  
  maximumStayDays: {
    type: Number,
    description: 'Maximum continuous stay allowed (null = unlimited)'
  },
  
  // ========== Status ==========
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  
  maintenanceMode: {
    type: Boolean,
    default: false,
    description: 'If true, zone is closed for maintenance'
  },
  
  // ========== Booking History ==========
  bookings: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking'
  }],
  
  // ========== Timestamps ==========
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  updatedAt: {
    type: Date,
    default: Date.now
  },
  
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
});

// Middleware: Update updatedAt before save
petZoneSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Method: Check if zone has available slots
petZoneSchema.methods.hasAvailableSlots = function() {
  return this.occupied < this.capacity && this.isActive && !this.maintenanceMode;
};

// Method: Get available slots count
petZoneSchema.methods.getAvailableSlots = function() {
  return this.capacity - this.occupied;
};

// Method: Increment occupied count
petZoneSchema.methods.incrementOccupied = async function() {
  if (!this.hasAvailableSlots()) {
    throw new Error('Zone is at full capacity');
  }
  this.occupied += 1;
  return this.save();
};

// Method: Decrement occupied count
petZoneSchema.methods.decrementOccupied = async function() {
  if (this.occupied > 0) {
    this.occupied -= 1;
    return this.save();
  }
  return this;
};

// Static method: Get available zones
petZoneSchema.statics.getAvailableZones = function() {
  return this.find({
    isActive: true,
    maintenanceMode: false,
    $expr: { $lt: ['$occupied', '$capacity'] }
  }).sort({ zoneName: 1 });
};

// Static method: Get zone occupancy stats
petZoneSchema.statics.getOccupancyStats = async function() {
  return this.aggregate([
    {
      $match: { isActive: true }
    },
    {
      $group: {
        _id: null,
        totalCapacity: { $sum: '$capacity' },
        totalOccupied: { $sum: '$occupied' },
        totalZones: { $sum: 1 },
        averageOccupancy: { $avg: { $multiply: [{ $divide: ['$occupied', '$capacity'] }, 100] } }
      }
    },
    {
      $project: {
        _id: 0,
        totalCapacity: 1,
        totalOccupied: 1,
        totalZones: 1,
        availableSlots: { $subtract: ['$totalCapacity', '$totalOccupied'] },
        averageOccupancy: { $round: ['$averageOccupancy', 2] }
      }
    }
  ]);
};

// Index for performance
petZoneSchema.index({ isActive: 1, maintenanceMode: 1 });
petZoneSchema.index({ zoneName: 1, isActive: 1 });
petZoneSchema.index({ petTypes: 1, isActive: 1 });

module.exports = mongoose.model('PetZone', petZoneSchema);