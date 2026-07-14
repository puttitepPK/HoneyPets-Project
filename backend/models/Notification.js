const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  // ผู้รับการแจ้งเตือน
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // ประเภทการแจ้งเตือน
  type: {
    type: String,
    enum: [
      'booking_created',
      'booking_confirmed',
      'booking_rejected',
      'booking_cancelled',
      'booking_expired',
      'cancellation_request_submitted',
      'cancellation_request_pending',
      'cancellation_request_approved',
      'cancellation_request_rejected',
      'check_in_reminder',
      'check_out_reminder',
      'payment_received',
      'payment_pending',
      'payment_completed',
      'payment_confirmed',
      'deposit_refunded',
      'review_reminder',
      'pet_health_alert',
      'pet_activity_update',
      'vaccine_reminder',
      'vaccine_recorded',
      'vaccine_confirmed',
      'vaccine_status_updated',
      'pet_pending_approval',
      'pet_approval_rejected',
      'pet_approval_approved',
      'zone_maintenance',
      'promotion',
      'system_announcement'
    ],
    required: true,
    index: true
  },
  
  // หัวข้อและข้อความ
  title: {
    type: String,
    required: true
  },
  
  message: {
    type: String,
    required: true
  },
  
  // ข้อมูลที่เกี่ยวข้อง
  relatedData: {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking'
    },
    pet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Pet'
    },
    payment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment'
    }
  },

  // 🆕 Vaccine-specific data
  petId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pet'
  },
  updates: [{
    code: { type: String },
    oldStatus: { type: String },
    newStatus: { type: String }
  }],
  
  // สถานะการอ่าน
  read: {
    type: Boolean,
    default: false,
    index: true
  },
  
  readAt: {
    type: Date
  },
  
  // ช่องทางการส่ง
  channels: [{
    type: String,
    enum: ['in-app', 'email', 'sms', 'line']
  }],
  
  // สถานะการส่ง
  deliveryStatus: {
    email: {
      sent: { type: Boolean, default: false },
      sentAt: { type: Date },
      error: { type: String }
    },
    sms: {
      sent: { type: Boolean, default: false },
      sentAt: { type: Date },
      error: { type: String }
    },
    line: {
      sent: { type: Boolean, default: false },
      sentAt: { type: Date },
      error: { type: String }
    }
  },
  
  // ระดับความสำคัญ
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  
  // Action Link
  actionUrl: {
    type: String
  },
  
  // วันหมดอายุ (สำหรับ promotion)
  expiresAt: {
    type: Date
  },
  
  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  }
});

// Middleware: ตั้งค่า readAt เมื่อ read = true
notificationSchema.pre('save', function(next) {
  if (this.isModified('read') && this.read && !this.readAt) {
    this.readAt = new Date();
  }
  next();
});

// Method: ทำเครื่องหมายว่าอ่านแล้ว
notificationSchema.methods.markAsRead = function() {
  this.read = true;
  this.readAt = new Date();
  return this.save();
};

// Static method: หาการแจ้งเตือนที่ยังไม่อ่าน
notificationSchema.statics.findUnread = function(userId) {
  return this.find({ 
    user: userId, 
    read: false 
  }).sort({ createdAt: -1 });
};

// Static method: นับจำนวนที่ยังไม่อ่าน
notificationSchema.statics.countUnread = function(userId) {
  return this.countDocuments({ 
    user: userId, 
    read: false 
  });
};

// Static method: ลบการแจ้งเตือนที่เก่า
notificationSchema.statics.deleteOld = function(daysOld = 90) {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysOld);
  
  return this.deleteMany({
    createdAt: { $lt: cutoffDate },
    read: true
  });
};

// Index สำหรับการค้นหา
notificationSchema.index({ user: 1, read: 1, createdAt: -1 });
notificationSchema.index({ type: 1 });
notificationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL index

module.exports = mongoose.model('Notification', notificationSchema);
