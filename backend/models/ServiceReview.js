const mongoose = require('mongoose');

const serviceReviewSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  service: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service',
    required: true,
    index: true
  },
  
  serviceType: {
    type: String,
    enum: ['grooming', 'boarding', 'veterinary'],
    default: 'grooming'
  },
  
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    index: true
  },
  
  comment: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 500
  },
  
  helpfulCount: {
    type: Number,
    default: 0
  },
  
  helpfulBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  
  isVerifiedCustomer: {
    type: Boolean,
    default: false
  },
  
  verifiedByBooking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking'
  },
  
  isReported: {
    type: Boolean,
    default: false
  },
  
  reportedBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  
  reportReason: {
    type: String
  },
  
  isHidden: {
    type: Boolean,
    default: false,
    index: true
  },
  
  editedAt: {
    type: Date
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

serviceReviewSchema.index({ service: 1, createdAt: -1 });
serviceReviewSchema.index({ user: 1, service: 1 }, { unique: true });
serviceReviewSchema.index({ isHidden: 1, createdAt: -1 });

serviceReviewSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

serviceReviewSchema.methods.markAsHelpful = async function(userId) {
  const index = this.helpfulBy.indexOf(userId);
  if (index === -1) {
    this.helpfulBy.push(userId);
    this.helpfulCount += 1;
  } else {
    this.helpfulBy.splice(index, 1);
    this.helpfulCount -= 1;
  }
  return this.save();
};

serviceReviewSchema.methods.reportReview = async function(userId, reason) {
  if (!this.reportedBy.includes(userId)) {
    this.reportedBy.push(userId);
  }
  this.isReported = true;
  this.reportReason = reason;
  return this.save();
};

serviceReviewSchema.methods.canEdit = function(userId) {
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return this.user.toString() === userId.toString() && this.createdAt > twentyFourHoursAgo;
};

module.exports = mongoose.model('ServiceReview', serviceReviewSchema);
