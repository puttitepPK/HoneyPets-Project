const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const BookingHistory = require('../models/BookingHistory');

const parseDateValue = (value) => {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
};

const combineDateAndTime = (dateValue, timeValue) => {
  if (!dateValue || !timeValue) {
    return null;
  }
  const baseDate = parseDateValue(dateValue);
  if (!baseDate) {
    return null;
  }
  const parts = String(timeValue).split(':');
  if (parts.length < 2) {
    return null;
  }
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return null;
  }
  const combined = new Date(baseDate);
  combined.setHours(hours, minutes, 0, 0);
  return combined;
};

// 1
router.get('/', authenticateToken, async (req, res) => {
  try {
    console.log('📜 [/api/pet-history] Request received');
    console.log('👤 User ID:', req.user.userId);

    const histories = await BookingHistory.find({
      customerId: req.user.userId
    })
      .populate('petId', 'name type species weight petImage')
      .populate('roomId', 'zoneName dailyRate capacity')
      .populate('bookingId', 'createdAt requestedCheckInTime requestedCheckOutTime scheduledCheckIn scheduledCheckOut checkInDate checkInTime checkOutDate checkOutTime appliedPromotion')
      .populate('bookingId.appliedPromotion.promotionId')
      .sort({ checkOutDate: -1, createdAt: -1 })
      .lean();

    console.log('✅ Found histories:', histories.length);

    const formattedHistories = histories.map(record => {
      const bookingDoc = record.bookingId && typeof record.bookingId === 'object' && record.bookingId !== null && record.bookingId._id
        ? record.bookingId
        : null;
      const bookingId = bookingDoc?._id || record.bookingId || null;
      const bookingCreatedAt = parseDateValue(bookingDoc?.createdAt) || parseDateValue(record.createdAt);
      const combinedScheduledCheckIn = combineDateAndTime(bookingDoc?.checkInDate, bookingDoc?.checkInTime);
      const combinedScheduledCheckOut = combineDateAndTime(bookingDoc?.checkOutDate, bookingDoc?.checkOutTime);
      const scheduledCheckIn = parseDateValue(bookingDoc?.scheduledCheckIn) || combinedScheduledCheckIn || parseDateValue(record.checkInDate) || bookingCreatedAt;
      const scheduledCheckOut = parseDateValue(bookingDoc?.scheduledCheckOut) || combinedScheduledCheckOut || parseDateValue(record.checkOutDate) || bookingCreatedAt;
      const requestedCheckInTime = parseDateValue(bookingDoc?.requestedCheckInTime) || scheduledCheckIn;
      const requestedCheckOutTime = parseDateValue(bookingDoc?.requestedCheckOutTime) || scheduledCheckOut;

      return {
        _id: record._id,
        bookingId,
        bookingNumber: record.bookingNumber,
        petName: record.petName,
        petType: record.petType,
        petBreed: record.petBreed,
        petPhoto: record.petPhoto,
        pet: record.petId,
        checkInDate: record.checkInDate,
        checkOutDate: record.checkOutDate,
        numberOfNights: record.numberOfNights,
        pricing: record.pricing,
        paymentStatus: record.paymentStatus,
        paymentMethod: record.paymentMethod,
        paymentDate: record.paymentDate,
        visitNumber: record.visitNumber,
        isPromotionEligible: record.isPromotionEligible,
        roomNumber: record.roomNumber,
        roomType: record.roomType,
        room: record.roomId,
        specialNotes: record.specialNotes,
        petStatusHistory: record.petStatusHistory,
        completedAt: record.completedAt,
        archivedAt: record.archivedAt,
        customerName: record.customerName,
        customerEmail: record.customerEmail,
        customerPhone: record.customerPhone,
        requestedCheckInTime,
        requestedCheckOutTime,
        scheduledCheckIn,
        scheduledCheckOut,
        checkInTime: bookingDoc?.checkInTime || null,
        checkOutTime: bookingDoc?.checkOutTime || null,
        bookingCreatedAt,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        promotion: bookingDoc?.appliedPromotion?.promotionName,
        promotionDiscount: bookingDoc?.appliedPromotion?.discountAmount
      };
    });

    res.json({
      success: true,
      message: 'Pet history retrieved successfully',
      data: {
        histories: formattedHistories,
        total: formattedHistories.length
      }
    });
  } catch (error) {
    console.error('❌ Error fetching pet history:', error);
    res.status(500).json({
      success: false,
      message: 'ไม่สามารถโหลดประวัติได้',
      error: error.message
    });
  }
});

// 2
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const history = await BookingHistory.findOne({
      _id: req.params.id,
      customerId: req.user.userId
    })
      .populate('petId')
      .populate('roomId')
      .populate('bookingId');

    if (!history) {
      return res.status(404).json({
        success: false,
        message: 'ไม่พบประวัติ'
      });
    }

    res.json({
      success: true,
      data: { history }
    });
  } catch (error) {
    console.error('❌ Error fetching history detail:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาด',
      error: error.message
    });
  }
});

// 3
router.get('/stats/:petId', authenticateToken, async (req, res) => {
  try {
    const histories = await BookingHistory.find({
      petId: req.params.petId,
      customerId: req.user.userId
    }).lean();

    const stats = {
      totalBookings: histories.length,
      totalNights: histories.reduce((sum, h) => sum + (h.numberOfNights || 0), 0),
      totalSpent: histories.reduce((sum, h) => sum + (h.pricing?.totalAmount || 0), 0),
      averagePrice:
        histories.length > 0
          ? histories.reduce((sum, h) => sum + (h.pricing?.totalAmount || 0), 0) / histories.length
          : 0,
      lastCheckout: histories.length > 0 ? histories[0].checkOutDate : null
    };

    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('❌ Error fetching stats:', error);
    res.status(500).json({
      success: false,
      message: 'เกิดข้อผิดพลาด',
      error: error.message
    });
  }
});

module.exports = router;