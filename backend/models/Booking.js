const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema({
  // ข้อมูลลูกค้า
  customer: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    index: true
  },
  
  // ข้อมูลสัตว์เลี้ยง
  pet: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Pet', 
    required: true,
    index: true
  },
  
  // 🆕 Zone information (new)
  zone: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PetZone',
    description: 'Pet zone for this booking'
  },
  
  // วันที่และระยะเวลา
  checkInDate: { 
    type: Date, 
    required: true,
    index: true
  },
  checkInTime: {
    type: String,
    required: true,
    validate: {
      validator: function(v) {
        return /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v);
      },
      message: 'Invalid time format. Use HH:mm'
    }
  },
  checkOutDate: { 
    type: Date, 
    required: true,
    index: true
  },
  checkOutTime: {
    type: String,
    required: true,
    validate: {
      validator: function(v) {
        return /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v);
      },
      message: 'Invalid time format. Use HH:mm'
    }
  },
  scheduledCheckIn: {
    type: Date
  },
  scheduledCheckOut: {
    type: Date
  },
  requestedCheckInTime: {
    type: Date,
    description: 'User-selected check-in date and time at booking'
  },
  requestedCheckOutTime: {
    type: Date,
    description: 'User-selected check-out date and time at booking'
  },
  duration: { 
    type: Number, 
    required: true 
  }, // จำนวนวัน
  
  // บริการหลัก (การฝาก)
  boardingService: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service'
  },
  basePrice: { 
    type: Number, 
    required: true 
  },
  
  // บริการเสริม (อาบน้ำ, ตัดขน, วัคซีน)
  additionalServices: [{
    service: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Service' 
    },
    name: {
      type: String,
      trim: true
    },
    price: { type: Number },
    status: {
      type: String,
      enum: ['pending', 'completed'],
      default: 'pending'
    }
  }],
  
  additionalVaccines: {
    type: [{
      vaccineType: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'VaccineType',
        required: true
      },
      name: {
        type: String,
        required: true,
        trim: true
      },
      price: {
        type: Number,
        required: true,
        enum: [200],
        default: 200
      }
    }],
    default: []
  },
  additionalCharges: [{
    reason: {
      type: String,
      required: true,
      trim: true
    },
    amount: {
      type: Number,
      required: true,
      min: 0
    },
    note: {
      type: String,
      trim: true
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'void'],
      default: 'pending'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdByRole: {
      type: String,
      enum: ['admin', 'staff']
    },
    createdAt: {
      type: Date,
      default: Date.now
    },
    updatedAt: {
      type: Date,
      default: Date.now
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: {
      type: Date
    },
    paidBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    paidAt: {
      type: Date
    }
  }],
  additionalChargesSummary: {
    total: {
      type: Number,
      default: 0
    },
    pending: {
      type: Number,
      default: 0
    },
    paid: {
      type: Number,
      default: 0
    }
  },
  outstandingBalance: {
    type: Number,
    default: 0
  },
  
  // 🆕 Services array (simple service names, new)
  services: [{
    type: String,
    enum: ['Bath', 'Grooming', 'Vaccination', 'Medicine', 'Checkup'],
    description: 'Selected services for this booking'
  }],
  
  // Payment status (replaces deposit logic)
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid'],
    default: 'pending',
    description: 'Payment status for the booking'
  },
  
  // 🆕 Auto-expire timestamp (new)
  expiresAt: {
    type: Date,
    description: 'Booking expires if not approved by this time'
  },
  
  // ราคารวม
  totalPrice: { 
    type: Number, 
    required: true 
  },

  // Promotion information
  appliedPromotion: {
    promotionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Promotion',
      default: null
    },
    promotionName: {
      type: String,
      default: null
    },
    discountPercentage: {
      type: Number,
      default: 0
    },
    discountAmount: {
      type: Number,
      default: 0
    },
    appliedAt: {
      type: Date,
      default: null
    }
  },

  originalPrice: {
    type: Number,
    description: 'Price before any discount'
  },

  finalPrice: {
    type: Number,
    description: 'Final price after discount (if any)'
  },

  // สถานะการจอง
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'checked-in', 'checked-out', 'cancelled', 'rejected', 'expired'],
    default: 'pending',
    index: true
  },
  
  // ช่องทางการจอง
  channel: {
    type: String,
    enum: ['online', 'walk-in'],
    default: 'online',
    index: true
  },
  
  // ข้อมูลสัตว์เลี้ยงตอนเข้า-ออก
  checkInWeight: { type: Number },
  checkOutWeight: { type: Number },
  timeViolation: {
    lateCheckIn: {
      minutes: { type: Number, default: 0 },
      fee: { type: Number, default: 0 }
    },
    earlyCheckOut: {
      minutes: { type: Number, default: 0 },
      refund: { type: Number, default: 0 }
    },
    lateCheckOut: {
      minutes: { type: Number, default: 0 },
      fee: { type: Number, default: 0 }
    }
  },
  actualCheckInTime: { type: Date },
  actualCheckOutTime: { type: Date },
  
  petStatus: {
    currentStatus: {
      type: String,
      enum: ['กิน', 'เล่น', 'นอน', 'อาบน้ำ', 'เดิน'],
      default: null
    },
    lastUpdated: { type: Date },
    updatedBy: {
      type: String,
      enum: ['admin', 'staff', 'system'],
      default: 'system'
    },
    updatedByUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    manualOverride: {
      type: Boolean,
      default: false
    },
    manualOverrideUntil: { type: Date },
    history: [{
      status: {
        type: String,
        enum: ['กิน', 'เล่น', 'นอน', 'อาบน้ำ', 'เดิน']
      },
      timestamp: {
        type: Date,
        default: Date.now
      },
      updatedBy: {
        type: String,
        enum: ['admin', 'staff', 'system']
      },
      updatedByUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    }]
  },
  dailyActivities: [{
    date: { type: Date },
    activities: [{
      type: String,
      enum: ['eat', 'play', 'sleep', 'bath', 'groom', 'walk', 'medicine', 'checkup']
    }],
    notes: { type: String },
    photos: [{ type: String }], // Base64 or URLs
    recordedBy: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'User' 
    },
    recordedAt: { type: Date, default: Date.now }
  }],
  
  // สถานะสุขภาพ
  healthStatus: {
    type: String,
    enum: ['healthy', 'sick', 'under-observation', 'emergency'],
    default: 'healthy'
  },
  healthNotes: { type: String },
  
  // หมายเหตุพิเศษ
  specialRequests: { type: String },
  internalNotes: { type: String }, // หมายเหตุสำหรับพนักงาน
  
  // การยกเลิก/ปฏิเสธ
  cancellationReason: { type: String },
  cancelledAt: { type: Date },
  cancelledBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },
  
  // 🆕 Cancellation request workflow
  cancellationRequest: {
    status: {
      type: String,
      enum: ['none', 'pending', 'approved', 'rejected'],
      default: 'none',
      description: 'Status of cancellation request: none, pending (awaiting approval), approved, or rejected'
    },
    reason: {
      type: String,
      description: 'Reason provided by customer for cancellation'
    },
    submittedAt: {
      type: Date,
      description: 'When the cancellation request was submitted'
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      description: 'Customer who submitted the cancellation request'
    },
    approvedAt: {
      type: Date,
      description: 'When the cancellation request was approved by admin/staff'
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      description: 'Admin/Staff who approved the cancellation request'
    },
    rejectedAt: {
      type: Date,
      description: 'When the cancellation request was rejected'
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      description: 'Admin/Staff who rejected the cancellation request'
    },
    rejectionReason: {
      type: String,
      description: 'Reason for rejecting the cancellation request'
    }
  },
  
  rejectionReason: { type: String },
  rejectedAt: { type: Date },
  rejectedBy: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },
  
  // พนักงานที่จัดการ
  assignedStaff: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User' 
  },
  
  // การชำระเงิน
  payment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment'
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

// Middleware: อัพเดต updatedAt และ finalPrice
bookingSchema.pre('save', function(next) {
  if (this.isModified('additionalCharges') || this.isModified('totalPrice') || this.isModified('appliedPromotion')) {
    // Update additional charges summary
    const summary = this.additionalCharges.reduce((acc, charge) => {
      const amount = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
      if (charge.status === 'void') {
        return acc;
      }
      acc.total += amount;
      if (charge.status === 'pending') {
        acc.pending += amount;
      }
      if (charge.status === 'paid') {
        acc.paid += amount;
      }
      return acc;
    }, { total: 0, pending: 0, paid: 0 });
    this.additionalChargesSummary = summary;
    this.outstandingBalance = summary.pending;

    // Calculate final price
    this.finalPrice = this.calculateFinalPrice();
  }
  this.updatedAt = Date.now();
  next();
});

// Virtual: จำนวนวันที่เหลือ
bookingSchema.virtual('daysRemaining').get(function() {
  if (this.status !== 'checked-in') return null;
  const now = new Date();
  const diff = this.checkOutDate - now;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
});

// Method: เพิ่มกิจกรรมรายวัน
bookingSchema.methods.addDailyActivity = function(activityData) {
  this.dailyActivities.push(activityData);
  return this.save();
};

bookingSchema.methods.addAdditionalCharge = function(chargeData, userContext = {}) {
  if (!chargeData || !chargeData.reason || chargeData.amount === undefined || chargeData.amount === null) {
    throw new Error('Invalid charge data');
  }
  const amount = typeof chargeData.amount === 'number' ? chargeData.amount : parseFloat(chargeData.amount);
  if (Number.isNaN(amount) || amount < 0) {
    throw new Error('Invalid charge amount');
  }
  const charge = {
    reason: chargeData.reason.trim(),
    amount,
    note: chargeData.note ? chargeData.note.trim() : undefined,
    status: chargeData.status && ['pending', 'paid', 'void'].includes(chargeData.status) ? chargeData.status : 'pending',
    createdAt: new Date(),
    updatedAt: new Date()
  };
  if (userContext.userId) {
    charge.createdBy = userContext.userId;
  }
  if (userContext.role) {
    charge.createdByRole = userContext.role;
  }
  this.additionalCharges.push(charge);
  return charge;
};

// Static method: หาการจองที่กำลังดำเนินการ
bookingSchema.statics.findActiveBookings = function() {
  return this.find({
    status: { $in: ['confirmed', 'checked-in'] },
    checkOutDate: { $gte: new Date() }
  }).populate('customer pet');
};

// Static method: หาการจองที่รอดำเนินการ
bookingSchema.statics.findPendingBookings = function() {
  return this.find({ status: 'pending' })
    .populate('customer pet')
    .sort({ createdAt: -1 });
};

// 🆕 Static method: Find expired bookings (new)
bookingSchema.statics.findExpiredBookings = function() {
  return this.find({
    status: 'pending',
    expiresAt: { $lt: new Date() }
  });
};

// 🆕 Static method: Find bookings by zone (new)
bookingSchema.statics.findByZone = function(zoneId) {
  return this.find({
    zone: zoneId,
    status: { $in: ['confirmed', 'checked-in'] }
  }).populate('pet');
};

// 🆕 Static method: Find pending cancellation requests (new)
bookingSchema.statics.findPendingCancellationRequests = function() {
  return this.find({
    'cancellationRequest.status': 'pending'
  })
    .populate('customer', 'username displayName email phone')
    .populate('pet', 'name type petImage')
    .populate('cancellationRequest.submittedBy', 'username displayName email')
    .sort({ 'cancellationRequest.submittedAt': -1 });
};

// Method: Mark booking as paid
bookingSchema.methods.markAsPaid = async function() {
  this.paymentStatus = 'paid';
  return this.save();
};

// Method: Check if booking is paid
bookingSchema.methods.isPaid = function() {
  return this.paymentStatus === 'paid';
};

// Method: Calculate final price (totalPrice - discount + additional charges)
bookingSchema.methods.calculateFinalPrice = function() {
  let finalPrice = this.totalPrice || 0;

  // Apply promotion discount if exists
  if (this.appliedPromotion && this.appliedPromotion.discountAmount) {
    finalPrice -= this.appliedPromotion.discountAmount;
  }

  // Additional charges are already included in totalPrice via pre-save hook
  // But ensure finalPrice is never negative
  return Math.max(0, finalPrice);
};

// 🆕 Method: Check if booking is expired (new)
bookingSchema.methods.isExpired = function() {
  return this.status === 'pending' && this.expiresAt && this.expiresAt < new Date();
};

// 🆕 Method: Set expiration time (new)
bookingSchema.methods.setExpirationTime = function(hoursFromNow = 24) {
  const expirationTime = new Date();
  expirationTime.setHours(expirationTime.getHours() + hoursFromNow);
  this.expiresAt = expirationTime;
  return this.save();
};

// Index สำหรับการค้นหา
bookingSchema.index({ customer: 1, status: 1 });
bookingSchema.index({ checkInDate: 1, checkOutDate: 1 });
bookingSchema.index({ channel: 1, createdAt: -1 });
bookingSchema.index({ zone: 1, status: 1 }); // 🆕 Zone index (new)
bookingSchema.index({ expiresAt: 1, status: 1 }); // 🆕 Expiration index (new)
bookingSchema.index({ 'petStatus.currentStatus': 1 });
bookingSchema.index({ status: 1, 'petStatus.lastUpdated': 1 });

module.exports = mongoose.model('Booking', bookingSchema);
