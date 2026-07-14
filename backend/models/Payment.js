const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  // เชื่อมกับการจอง
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    required: true,
    index: true
  },
  
  // เชื่อมกับลูกค้า
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // จำนวนเงิน
  amount: {
    type: Number,
    required: true
  },
  
  // ประเภทการชำระเงิน
  type: {
    type: String,
    enum: ['booking', 'additional_charges'],
    default: 'booking'
  },
  
  // วิธีการชำระเงิน
  method: {
    type: String,
    enum: ['cash', 'credit-card', 'debit-card', 'qr-promptpay', 'bank-transfer', 'online'],
    required: true
  },
  
  // สถานะการชำระเงิน
  status: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded', 'cancelled'],
    default: 'pending',
    index: true
  },
  
  // รายละเอียดการชำระเงิน
  transactionId: { type: String }, // หมายเลขธุรกรรม
  receiptNumber: { 
    type: String,
    unique: true,
    sparse: true
  }, // เลขที่ใบเสร็จ
  
  // หลักฐานการชำระเงิน
  paymentProof: { type: String }, // Base64 image สำหรับ slip โอนเงิน
  
  // ข้อมูลการคืนเงิน
  refund: {
    amount: { type: Number },
    reason: { type: String },
    refundType: {
      type: String,
      enum: ['customer_cancellation', 'admin_refusal', 'system_refund'],
      description: 'Type of refund'
    },
    refundPercentage: {
      type: Number,
      description: 'Percentage of refund (0-100)'
    },
    daysBeforeCancellation: {
      type: Number,
      description: 'Days before check-in date when cancellation occurred'
    },
    refundedAt: { type: Date },
    refundedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  
  // พนักงานที่รับชำระเงิน
  receivedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // หมายเหตุ
  notes: { type: String },
  
  // ช่องทางการชำระ
  channel: {
    type: String,
    enum: ['online', 'walk-in'],
    default: 'online'
  },
  
  // วันที่ชำระเงิน
  paidAt: { type: Date },
  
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
paymentSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // สร้างเลขที่ใบเสร็จอัตโนมัติ ถ้ายังไม่มี และชำระเงินแล้ว
  if (this.status === 'completed' && !this.receiptNumber) {
    const timestamp = Date.now().toString().slice(-8);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    this.receiptNumber = `RC${timestamp}${random}`;
  }
  
  next();
});

// Method: ทำการคืนเงิน
paymentSchema.methods.processRefund = function(amount, reason, refundedBy) {
  this.status = 'refunded';
  this.refund = {
    amount: amount,
    reason: reason,
    refundedAt: new Date(),
    refundedBy: refundedBy
  };
  return this.save();
};

// Method: ทำการคืนเงินพร้อมรายละเอียดนโยบาย
paymentSchema.methods.processRefundWithPolicy = function(amount, reason, refundType, refundPercentage, daysBeforeCancellation, refundedBy) {
  this.status = 'refunded';
  this.refund = {
    amount: amount,
    reason: reason,
    refundType: refundType,
    refundPercentage: refundPercentage,
    daysBeforeCancellation: daysBeforeCancellation,
    refundedAt: new Date(),
    refundedBy: refundedBy
  };
  return this.save();
};

// Static method: คำนวณรายได้รวม
paymentSchema.statics.calculateTotalRevenue = async function(startDate, endDate) {
  const result = await this.aggregate([
    {
      $match: {
        status: { $in: ['completed', 'refunded'] },
        type: { $ne: 'additional_charges' },
        paidAt: {
          $gte: startDate,
          $lte: endDate
        }
      }
    },
    {
      $group: {
        _id: null,
        total: { 
          $sum: {
            $cond: [
              { $eq: ['$status', 'refunded'] },
              { $subtract: ['$amount', { $ifNull: ['$refund.amount', 0] }] },
              '$amount'
            ]
          }
        },
        count: { $sum: 1 }
      }
    }
  ]);
  
  return result.length > 0 ? result[0] : { total: 0, count: 0 };
};

// Static method: รายงานรายได้ตามช่องทาง
paymentSchema.statics.getRevenueByChannel = async function(startDate, endDate) {
  return await this.aggregate([
    {
      $match: {
        status: 'completed',
        paidAt: {
          $gte: startDate,
          $lte: endDate
        }
      }
    },
    {
      $group: {
        _id: '$channel',
        total: { $sum: '$amount' },
        count: { $sum: 1 }
      }
    }
  ]);
};

// Index สำหรับการค้นหา
paymentSchema.index({ status: 1, paidAt: -1 });
paymentSchema.index({ receiptNumber: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
