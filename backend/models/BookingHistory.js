const mongoose = require('mongoose');

const addonServiceSchema = new mongoose.Schema({
  serviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Service'
  },
  serviceName: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    default: 0
  },
  quantity: {
    type: Number,
    default: 1
  }
}, { _id: false });

const pricingSchema = new mongoose.Schema({
  roomRate: {
    type: Number,
    default: 0
  },
  roomTotal: {
    type: Number,
    default: 0
  },
  addonServices: {
    type: [addonServiceSchema],
    default: []
  },
  addonTotal: {
    type: Number,
    default: 0
  },
  lateFee: {
    type: Number,
    default: 0
  },
  subtotal: {
    type: Number,
    default: 0
  },
  tax: {
    type: Number,
    default: 0
  },
  totalAmount: {
    type: Number,
    default: 0
  },
  promotions: {
    type: [{
      promotionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Promotion'
      },
      name: {
        type: String,
        trim: true
      },
      amount: {
        type: Number,
        default: 0
      },
      percentage: {
        type: Number,
        default: 0
      }
    }],
    default: []
  },
  promotionTotal: {
    type: Number,
    default: 0
  },
  additionalCharges: {
    type: [{
      reason: {
        type: String,
        trim: true
      },
      amount: {
        type: Number,
        default: 0
      },
      status: {
        type: String,
        trim: true
      },
      note: {
        type: String,
        trim: true
      },
      createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      createdByName: {
        type: String,
        trim: true
      },
      createdByRole: {
        type: String,
        trim: true
      },
      createdAt: {
        type: Date
      },
      paidBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      paidByName: {
        type: String,
        trim: true
      },
      paidAt: {
        type: Date
      }
    }],
    default: []
  },
  additionalChargesTotal: {
    type: Number,
    default: 0
  },
  outstandingBalance: {
    type: Number,
    default: 0
  }
}, { _id: false });

const historyStatusSchema = new mongoose.Schema({
  status: {
    type: String,
    trim: true
  },
  timestamp: {
    type: Date
  },
  updatedBy: {
    type: String,
    trim: true
  },
  updatedByUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, { _id: false });

const bookingHistorySchema = new mongoose.Schema({
  bookingId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Booking',
    required: true,
    index: true
  },
  bookingNumber: {
    type: String,
    trim: true,
    index: true
  },
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  customerName: {
    type: String,
    trim: true
  },
  customerEmail: {
    type: String,
    trim: true
  },
  customerPhone: {
    type: String,
    trim: true
  },
  customerAvatar: {
    type: String
  },
  petId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pet'
  },
  petName: {
    type: String,
    trim: true
  },
  petType: {
    type: String,
    trim: true
  },
  petBreed: {
    type: String,
    trim: true
  },
  petAge: {
    type: Number,
    default: 0
  },
  petWeight: {
    type: Number,
    default: 0
  },
  petPhoto: {
    type: String
  },
  roomId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'PetZone'
  },
  roomNumber: {
    type: String,
    trim: true
  },
  roomType: {
    type: String,
    trim: true
  },
  checkInDate: {
    type: Date
  },
  checkOutDate: {
    type: Date,
    index: true
  },
  numberOfNights: {
    type: Number,
    default: 0
  },
  pricing: {
    type: pricingSchema,
    default: () => ({})
  },
  paymentStatus: {
    type: String,
    trim: true
  },
  paymentMethod: {
    type: String,
    trim: true
  },
  paymentDate: {
    type: Date
  },
  visitNumber: {
    type: Number,
    default: 0,
    index: true
  },
  isPromotionEligible: {
    type: Boolean,
    default: false,
    index: true
  },
  completedAt: {
    type: Date,
    index: true
  },
  archivedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  specialNotes: {
    type: String,
    trim: true
  },
  petStatusHistory: {
    type: [historyStatusSchema],
    default: []
  }
}, {
  timestamps: true
});

bookingHistorySchema.index({ customerId: 1, checkOutDate: -1 });
bookingHistorySchema.index({ petId: 1, checkOutDate: -1 });
bookingHistorySchema.index({ bookingNumber: 1 });

module.exports = mongoose.model('BookingHistory', bookingHistorySchema);
