const mongoose = require('mongoose');

const promotionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true,
    index: true
  },

  type: {
    type: String,
    enum: ['auto_new_user', 'custom'],
    default: 'custom',
    required: true
  },

  discountPercentage: {
    type: Number,
    required: true,
    min: 1,
    max: 100
  },

  expirationDate: {
    type: Date,
    required: true
  },

  isActive: {
    type: Boolean,
    default: true,
    index: true
  },

  applicableToUsers: {
    type: String,
    enum: ['all_users', 'specific_users', 'new_users'],
    default: 'all_users'
  },

  assignedUsers: [{
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    assignedAt: {
      type: Date,
      default: Date.now
    },
    usedAt: {
      type: Date,
      default: null
    },
    usedInBooking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking'
    },
    isUsed: {
      type: Boolean,
      default: false
    }
  }],

  maxUsesPerUser: {
    type: Number,
    default: 1,
    description: 'How many times each user can use this promotion'
  },

  totalUsageLimit: {
    type: Number,
    default: null,
    description: 'Total times this promotion can be used across all users'
  },

  currentUsageCount: {
    type: Number,
    default: 0,
    description: 'Current number of times used'
  },

  description: {
    type: String,
    trim: true
  },

  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    description: 'Admin who created the promotion'
  },

  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },

  updatedAt: {
    type: Date,
    default: Date.now
  }
});

promotionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

promotionSchema.methods.isExpired = function() {
  return new Date() > this.expirationDate;
};

promotionSchema.methods.isValidForUser = function(userId) {
  if (this.isExpired()) return false;
  if (!this.isActive) return false;

  const userAssignment = this.assignedUsers.find(
    u => u.userId.toString() === userId.toString()
  );

  if (!userAssignment) return false;
  if (userAssignment.isUsed) return false;

  return true;
};

promotionSchema.methods.assignToUser = function(userId) {
  const existingAssignment = this.assignedUsers.find(
    u => u.userId.toString() === userId.toString()
  );

  if (!existingAssignment) {
    this.assignedUsers.push({
      userId,
      assignedAt: new Date(),
      isUsed: false
    });
  }

  return this.save();
};

promotionSchema.methods.usePromotion = function(userId, bookingId) {
  const userAssignment = this.assignedUsers.find(
    u => u.userId.toString() === userId.toString()
  );

  if (!userAssignment) {
    throw new Error('User not assigned this promotion');
  }

  if (userAssignment.isUsed) {
    throw new Error('Promotion already used by this user');
  }

  userAssignment.isUsed = true;
  userAssignment.usedAt = new Date();
  userAssignment.usedInBooking = bookingId;

  this.currentUsageCount += 1;

  return this.save();
};

promotionSchema.statics.findActivePromotions = function() {
  return this.find({
    isActive: true,
    expirationDate: { $gt: new Date() }
  }).sort({ createdAt: -1 });
};

promotionSchema.statics.findUserPromotions = function(userId) {
  return this.find({
    isActive: true,
    expirationDate: { $gt: new Date() },
    assignedUsers: {
      $elemMatch: {
        userId: userId,
        isUsed: false
      }
    }
  });
};

promotionSchema.statics.findExpiredPromotions = function() {
  return this.find({
    expirationDate: { $lt: new Date() }
  });
};

module.exports = mongoose.model('Promotion', promotionSchema);
