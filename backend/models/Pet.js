const mongoose = require('mongoose');

// Schema สำหรับวัคซีน
const vaccineRecordSchema = new mongoose.Schema({
  vaccineType: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'VaccineType',
    required: true
  },
  vaccineName: {
    type: String,
    required: true,
    trim: true
  },
  administered: {
    type: Boolean,
    default: false
  },
  pending: {
    type: Boolean,
    default: false
  },
  administeredDate: {
    type: Date,
    validate: {
      validator: function (value) {
        if (this.administered && !value) {
          return false;
        }
        return true;
      },
      message: 'administeredDate is required when administered is true'
    }
  },
  scheduledDate: {
    type: Date
  },
  notes: {
    type: String,
    trim: true
  }
}, { timestamps: true });

vaccineRecordSchema.pre('validate', function (next) {
  if (this.administered) {
    this.pending = false;
  }
  next();
});

// Schema สำหรับประวัติการฝาก (History Day)
const historyDaySchema = new mongoose.Schema({
  checkInDate: { type: Date, required: true },
  checkOutDate: { type: Date, required: true },
  duration: { type: Number, required: true }, // จำนวนวัน
  checkInWeight: { type: Number }, // น้ำหนักตอนเข้า (kg)
  checkOutWeight: { type: Number }, // น้ำหนักตอนออก (kg)
  basePrice: { type: Number, required: true }, // ราคาพื้นฐาน
  additionalServices: [{
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    price: { type: Number }
  }],
  additionalCharges: [{
    reason: { type: String, trim: true },
    amount: { type: Number, default: 0 },
    status: { type: String, trim: true },
    note: { type: String, trim: true }
  }],
  totalPrice: { type: Number, required: true },
  outstandingBalance: { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['reserved', 'checked-in', 'checked-out', 'cancelled'],
    default: 'reserved'
  },
  petStatus: {
    type: String,
    enum: ['alive', 'healthy', 'sick', 'deceased'],
    default: 'healthy'
  },
  activities: [{
    type: String,
    enum: ['eat', 'play', 'sleep', 'bath', 'groom', 'walk', 'medicine']
  }],
  notes: { type: String },
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  createdAt: { type: Date, default: Date.now }
}, { _id: true });

// ==================== Main Pet Schema ====================
const petSchema = new mongoose.Schema({
  // ========== ข้อมูลพื้นฐาน (เดิม) ==========
  owner: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    index: true
  },
  name: { 
    type: String, 
    required: true,
    trim: true
  },
  birthYear: { 
    type: Number, 
    required: true 
  },
  type: { 
    type: String, 
    enum: ['cat', 'dog'], 
    required: true 
  },
  species: { 
    type: String, 
    trim: true 
  }, // พันธุ์ เช่น 'Domestic', 'Siamese'
  weight: { 
    type: Number, 
    required: true 
  }, // น้ำหนักปัจจุบัน (kg)
  color: { type: String },
  gender: {
    type: String,
    enum: ['male', 'female', 'unknown'],
    default: 'unknown'
  },
  
  // ========== ข้อมูลวัคซีน (เดิม) ==========
  vaccines: {
    type: [vaccineRecordSchema],
    default: []
  },
  
  // เอกสารวัคซีน (Base64)
  vaccineDocument: { type: String },
  
  // 🆕 Multiple vaccine images (new)
  vaccineImages: [{
    type: String,
    description: 'Base64 encoded vaccine images'
  }],
  
  // 🆕 Vaccination preference (new)
  wantVaccinateAtShop: {
    type: Boolean,
    default: false,
    description: 'Customer wants to vaccinate at shop'
  },
  
  // รูปภาพสัตว์เลี้ยง
  petImage: { type: String },
  
  // ========== ประวัติการฝาก (เดิม) ==========
  history: [historyDaySchema],
  
  // ========== ข้อมูลสุขภาพเพิ่มเติม (เดิม) ==========
  healthNotes: { type: String },
  allergies: [{ type: String }],
  specialNeeds: { type: String },
  
  // ========== สถานะ (เดิม) ==========
  isActive: { 
    type: Boolean, 
    default: true 
  },
  archivedAt: {
    type: Date,
    default: null
  },
  pendingDeletionAt: {
    type: Date,
    default: null
  },
  
  // ========== 🆕 APPROVAL SYSTEM (ใหม่) ==========
  status: {
    type: String,
    enum: ['pending', 'approved', 'approved_with_vaccine_required', 'rejected'],
    default: 'pending',
    index: true  // เพิ่ม index เพื่อค้นหาเร็วขึ้น
  },
  approvedAt: {
    type: Date
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  rejectedAt: {
    type: Date
  },
  rejectedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  
  // ========== 🆕 RESUBMISSION TRACKING ==========
  resubmissionCount: {
    type: Number,
    default: 0,
    min: 0
  },
  rejectionHistory: [{
    _id: false,
    rejectedAt: {
      type: Date,
      required: true
    },
    rejectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    rejectionReason: {
      type: String,
      trim: true
    },
    resubmittedAt: {
      type: Date
    }
  }],
  lastResubmittedAt: {
    type: Date
  },
  
  // ========== 🆕 BOARDING & ZONE INFO (ใหม่) ==========
  boardingStartDate: {
    type: Date
  },
  boardingEndDate: {
    type: Date
  },
  boardingDays: {
    type: Number,
    default: 0
  },
  // Note: Zone info should be fetched from active Booking, not stored in Pet
  // This field is deprecated - use Booking.zone instead
  zone: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PetZone',
    default: null,
    description: 'Deprecated: Use zone from active booking instead'
  },
  
  // ========== 🆕 ADMIN VACCINATION INFO (ใหม่) ==========
  adminVaccineInfo: {
    status: {
      type: String,
      enum: ['OK', 'pending', 'expired'],
      default: 'pending'
    },
    date: { type: String },
    types: {
      VA: { type: Boolean, default: false },
      VB: { type: Boolean, default: false },
      VC: { type: Boolean, default: false },
      VD: { type: Boolean, default: false },
      VE: { type: Boolean, default: false },
      VF: { type: Boolean, default: false },
      VG: { type: Boolean, default: false }
    },
    // 🆕 CONFIRMED VACCINES TRACKING - tracks which vaccines have been confirmed by admin
    confirmedVaccines: {
      VA: { type: Boolean, default: false },
      VB: { type: Boolean, default: false },
      VC: { type: Boolean, default: false },
      VD: { type: Boolean, default: false },
      VE: { type: Boolean, default: false },
      VF: { type: Boolean, default: false },
      VG: { type: Boolean, default: false }
    },
    filledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    filledAt: { type: Date }
  },
  
  // ========== 🆕 DETAILED VACCINE STATUS TRACKING (ใหม่) ==========
  vaccineStatusInfo: {
    // Track each vaccine's status: "not-administered", "pending", "completed"
    VA: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Admin/Staff who marked as completed
      administeredAt: { type: Date },
      pendingSince: { type: Date } // When user selected it in booking
    },
    VB: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      administeredAt: { type: Date },
      pendingSince: { type: Date }
    },
    VC: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      administeredAt: { type: Date },
      pendingSince: { type: Date }
    },
    VD: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      administeredAt: { type: Date },
      pendingSince: { type: Date }
    },
    VE: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      administeredAt: { type: Date },
      pendingSince: { type: Date }
    },
    VF: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      administeredAt: { type: Date },
      pendingSince: { type: Date }
    },
    VG: {
      status: { type: String, enum: ['not-administered', 'pending', 'completed'], default: 'not-administered' },
      administeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      administeredAt: { type: Date },
      pendingSince: { type: Date }
    }
  },
  
  // ========== วันที่สร้าง/แก้ไข (เดิม) ==========
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
});

// ==================== Middleware (เดิม) ====================
// อัพเดต updatedAt ก่อน save
petSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// ==================== Methods (เดิม) ====================
// Method: เพิ่มประวัติการฝาก
petSchema.methods.addHistory = function(historyData) {
  this.history.push(historyData);
  return this.save();
};

// Method: คำนวณอายุ
petSchema.methods.calculateAge = function() {
  const currentYear = new Date().getFullYear();
  return currentYear - this.birthYear;
};

// ==================== 🆕 Methods ใหม่ (เพิ่ม) ====================
// Check approval status
petSchema.methods.isApproved = function() {
  return this.status === 'approved';
};

petSchema.methods.isPending = function() {
  return this.status === 'pending';
};

petSchema.methods.isRejected = function() {
  return this.status === 'rejected';
};

// 🆕 Check if vaccination is required at check-in
petSchema.methods.requiresVaccinationAtCheckIn = function() {
  return this.status === 'approved_with_vaccine_required';
};

// 🆕 Check if pet is eligible for booking
petSchema.methods.isEligibleForBooking = function() {
  return this.status === 'approved' || this.status === 'approved_with_vaccine_required';
};

// ==================== Static Methods (เดิม) ====================
// ค้นหาสัตว์เลี้ยงที่กำลังฝากอยู่
petSchema.statics.findCurrentlyBoarded = function() {
  return this.aggregate([
    { $unwind: '$history' },
    {
      $match: {
        'history.status': 'checked-in',
        'history.checkOutDate': { $gte: new Date() }
      }
    }
  ]);
};

// ==================== Indexes (เดิม + ใหม่) ====================
petSchema.index({ owner: 1, type: 1 });
petSchema.index({ name: 1 });
petSchema.index({ owner: 1, status: 1 });  // 🆕 เพิ่มใหม่
petSchema.index({ type: 1, status: 1 });   // 🆕 เพิ่มใหม่

module.exports = mongoose.model('Pet', petSchema);