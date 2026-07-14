const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  // ข้อมูลพื้นฐาน
  username: { 
    type: String, 
    unique: true, 
    sparse: true, 
    trim: true, 
    lowercase: true 
  },
  displayName: { 
    type: String 
  },
  email: { 
    type: String, 
    unique: true, 
    sparse: true, 
    lowercase: true, 
    trim: true 
  },
  password: { 
    type: String 
  },
  
  // OAuth
  googleId: { 
    type: String, 
    unique: true, 
    sparse: true 
  },
  name: { 
    type: String 
  },
  
  // ข้อมูลส่วนตัว
  firstName: { 
    type: String,
    trim: true
  },
  lastName: { 
    type: String,
    trim: true
  },
  phone: { 
    type: String, 
    sparse: true, 
    unique: true 
  },
  
  // รูปโปรไฟล์
  avatar: { 
    type: String 
  },
  
  // ที่อยู่
  address: {
    street: { type: String },
    city: { type: String },
    province: { type: String },
    postalCode: { type: String },
    country: { type: String, default: 'Thailand' }
  },
  
  // ข้อมูลติดต่อฉุกเฉิน
  emergencyContact: {
    name: { type: String },
    phone: { type: String },
    relation: { type: String }
  },
  
  // Role และสิทธิ์
  role: { 
    type: String, 
    enum: ['user', 'staff', 'admin'], 
    default: 'user',
    index: true
  },
  
  // สำหรับพนักงาน
  staffInfo: {
    employeeId: { type: String },
    position: { type: String },
    department: { type: String },
    hireDate: { type: Date },
    isActive: { type: Boolean, default: true }
  },
  
  // การตั้งค่าการแจ้งเตือน
  notificationPreferences: {
    email: { type: Boolean, default: true },
    sms: { type: Boolean, default: false },
    line: { type: Boolean, default: false },
    push: { type: Boolean, default: true }
  },
  
  // สถิติการใช้งาน
  stats: {
    totalBookings: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    lastBookingDate: { type: Date }
  },

  bookingStats: {
    totalVisits: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    lastVisitDate: { type: Date },
    isPromotionEligible: { type: Boolean, default: false },
    promotionsReceived: [
      {
        promotionId: { type: mongoose.Schema.Types.ObjectId },
        promotionType: { type: String, trim: true },
        receivedAt: { type: Date },
        usedAt: { type: Date },
        discountAmount: { type: Number, default: 0 }
      }
    ]
  },
  
  // สถานะบัญชี
  isActive: { 
    type: Boolean, 
    default: true 
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  
  // วันที่สำคัญ
  lastLogin: { 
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

// Middleware: อัพเดต updatedAt
userSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

// Virtual: ชื่อเต็ม
userSchema.virtual('fullName').get(function() {
  if (this.firstName && this.lastName) {
    return `${this.firstName} ${this.lastName}`;
  }
  return this.displayName || this.username || this.email;
});

// Method: อัพเดตสถิติการใช้งาน
userSchema.methods.updateBookingStats = async function(amount, visitDate = new Date()) {
  this.stats.totalBookings += 1;
  this.stats.totalSpent += amount;
  this.stats.lastBookingDate = visitDate;
  if (!this.bookingStats) {
    this.bookingStats = {
      totalVisits: 0,
      totalSpent: 0,
      lastVisitDate: null,
      isPromotionEligible: false,
      promotionsReceived: []
    };
  }
  this.bookingStats.totalVisits = (this.bookingStats.totalVisits || 0) + 1;
  this.bookingStats.totalSpent = (this.bookingStats.totalSpent || 0) + amount;
  this.bookingStats.lastVisitDate = visitDate;
  this.bookingStats.isPromotionEligible = this.bookingStats.totalVisits >= 5;
  return this.save();
};

// Method: บันทึก login
userSchema.methods.recordLogin = function() {
  this.lastLogin = new Date();
  return this.save();
};



// Static method: หา staff ที่ active
userSchema.statics.findActiveStaff = function() {
  return this.find({
    role: { $in: ['staff', 'admin'] },
    isActive: true,
    'staffInfo.isActive': true
  }).select('-password');
};

// Static method: สถิติลูกค้า
userSchema.statics.getCustomerStats = async function() {
  const result = await this.aggregate([
    {
      $match: { role: 'user' }
    },
    {
      $group: {
        _id: null,
        totalCustomers: { $sum: 1 },
        averageBookings: { $avg: '$stats.totalBookings' },
        averageSpent: { $avg: '$stats.totalSpent' },
        totalRevenue: { $sum: '$stats.totalSpent' }
      }
    }
  ]);
  
  return result.length > 0 ? result[0] : null;
};

// Index สำหรับการค้นหา
userSchema.index({ email: 1 });
userSchema.index({ phone: 1 });
userSchema.index({ role: 1, isActive: 1 });

module.exports = mongoose.model('User', userSchema);
