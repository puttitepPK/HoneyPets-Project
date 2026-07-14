// ==================== ADMIN BOOKINGS MANAGEMENT ====================
const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { authenticateToken, authorizeRole } = require('../middleware/authMiddleware');
const Booking = require('../models/Booking');
const BookingHistory = require('../models/BookingHistory');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');

/*1 */
router.get('/pending-approvals', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    // Find bookings that are 'confirmed' (paid but not yet approved)
    const pendingBookings = await Booking.find({
      status: 'confirmed',
      paymentStatus: 'paid'
    })
      .populate('customer', 'username displayName email phone')
      .populate('pet', 'name type petImage')
      .populate('payment', 'amount method paidAt')
      .populate('zone', 'zoneName capacity')
      .sort({ createdAt: -1 })
      .lean();

    // Count summary
    const stats = {
      totalPending: pendingBookings.length,
      totalAmountWaiting: pendingBookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0),
      byPetType: {},
      oldestBooking: pendingBookings.length > 0 ? pendingBookings[pendingBookings.length - 1].createdAt : null
    };

    // Calculate by pet type
    pendingBookings.forEach(booking => {
      const petType = booking.pet.type || 'Unknown';
      stats.byPetType[petType] = (stats.byPetType[petType] || 0) + 1;
    });

    res.json({
      success: true,
      message: `Found ${pendingBookings.length} pending approvals`,
      data: {
        bookings: pendingBookings,
        stats
      }
    });
  } catch (error) {
    console.error('Error fetching pending approvals:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending approvals',
      error: error.message
    });
  }
});

/*2 */
router.get('/payment-history', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { startDate, endDate, status } = req.query;

    const filter = {};
    if (startDate || endDate) {
      filter.paidAt = {};
      if (startDate) filter.paidAt.$gte = new Date(startDate);
      if (endDate) filter.paidAt.$lte = new Date(endDate);
    }
    if (status) filter.status = status;

    const payments = await Payment.find(filter)
      .populate('customer', 'username displayName email')
      .populate('booking', 'pet checkInDate totalPrice status')
      .sort({ paidAt: -1 })
      .limit(50)
      .lean();

    const summary = {
      total: payments.length,
      totalAmount: payments.reduce((sum, p) => sum + (p.amount || 0), 0),
      byMethod: {},
      byStatus: {}
    };

    payments.forEach(payment => {
      summary.byMethod[payment.method] = (summary.byMethod[payment.method] || 0) + 1;
      summary.byStatus[payment.status] = (summary.byStatus[payment.status] || 0) + 1;
    });

    res.json({
      success: true,
      data: {
        payments,
        summary
      }
    });
  } catch (error) {
    console.error('Error fetching payment history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payment history'
    });
  }
});

/*3 */
router.get('/dashboard-summary', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Booking status breakdown
    const statusCounts = await Booking.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    // Payment status breakdown
    const paymentCounts = await Booking.aggregate([
      {
        $group: {
          _id: '$paymentStatus',
          count: { $sum: 1 }
        }
      }
    ]);

    // Today's activity
    const todayCheckIns = await Booking.countDocuments({
      checkInDate: { $gte: today, $lt: tomorrow },
      status: { $in: ['confirmed', 'approved', 'checked-in'] }
    });

    const todayCheckOuts = await Booking.countDocuments({
      checkOutDate: { $gte: today, $lt: tomorrow },
      status: 'checked-in'
    });

    // Pending approvals
    const pendingApprovals = await Booking.countDocuments({
      status: 'confirmed',
      paymentStatus: 'paid'
    });

    // Recent notifications for admin
    const recentNotifications = await Notification.find({
      type: { $in: ['booking_created', 'payment_received', 'booking_confirmed'] }
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    res.json({
      success: true,
      data: {
        bookings: {
          byStatus: statusCounts,
          byPayment: paymentCounts,
          pendingApprovals,
          todayCheckIns,
          todayCheckOuts
        },
        recentNotifications,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard summary:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard summary'
    });
  }
});

/*4 */
router.get('/additional-charges', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { status } = req.query;
    const allowedStatuses = ['pending', 'paid', 'void'];  // แก้
    const filterStatus = status && allowedStatuses.includes(status) ? status : null;

    const bookingFilter = filterStatus
      ? { 'additionalCharges.status': filterStatus }
      : { 'additionalCharges.0': { $exists: true } };

    const bookings = await Booking.find(bookingFilter)
      .populate('pet', 'name type')
      .populate('customer', 'displayName username')
      .populate('additionalCharges.createdBy', 'displayName username role')
      .populate('additionalCharges.reviewedBy', 'displayName username role')
      .populate('additionalCharges.paidBy', 'displayName username role')
      .select('additionalCharges pet customer checkInDate checkOutDate totalPrice finalPrice zone');

    const summary = {
      total: 0,
      pending: 0,
      paid: 0,
      void: 0,
      amountPending: 0,
      amountPaid: 0
    };

    const items = [];

    bookings.forEach(booking => {
      booking.additionalCharges.forEach(charge => {
        if (filterStatus && charge.status !== filterStatus) {
          return;
        }
        const amount = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
        summary.total += 1;
        if (charge.status === 'pending') {
          summary.pending += 1;
          summary.amountPending += amount;
        } else if (charge.status === 'paid') {
          summary.paid += 1;
          summary.amountPaid += amount;
        } else if (charge.status === 'void') {
          summary.void += 1;
        }

        items.push({
          chargeId: charge._id,
          bookingId: booking._id,
          bookingReference: booking._id.toString().slice(-8).toUpperCase(),
          petName: booking.pet?.name || null,
          petType: booking.pet?.type || null,
          customerName: booking.customer?.displayName || booking.customer?.username || null,
          reason: charge.reason,
          amount,
          status: charge.status,
          note: charge.note,
          createdAt: charge.createdAt,
          createdBy: charge.createdBy ? {
            id: charge.createdBy._id,
            name: charge.createdBy.displayName || charge.createdBy.username,
            role: charge.createdBy.role
          } : null,
          reviewedBy: charge.reviewedBy ? {
            id: charge.reviewedBy._id,
            name: charge.reviewedBy.displayName || charge.reviewedBy.username,
            role: charge.reviewedBy.role,
            reviewedAt: charge.reviewedAt
          } : null,
          paidBy: charge.paidBy ? {
            id: charge.paidBy._id,
            name: charge.paidBy.displayName || charge.paidBy.username,
            role: charge.paidBy.role,
            paidAt: charge.paidAt
          } : null
        });
      });
    });

    res.json({
      success: true,
      data: {
        items,
        summary
      }
    });
  } catch (error) {
    console.error('Error fetching additional charges overview:', error);
    res.status(500).json({
      success: false,
      message: "Failed to load additional charges"
    });
  }
});

/*5 */
router.get('/booking-history', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const {
      customerId,
      customerName,
      petName,
      dateFrom,
      dateTo,
      minVisits,
      promotionEligible,
      hasExtraCharge,
      page = 1,
      limit = 10
    } = req.query;

    const matchStage = {};

    if (customerId && mongoose.Types.ObjectId.isValid(customerId)) {
      matchStage.customerId = new mongoose.Types.ObjectId(customerId);
    }

    if (customerName) {
      matchStage.customerName = { $regex: customerName, $options: 'i' };
    }

    if (petName) {
      matchStage.petName = { $regex: petName, $options: 'i' };
    }

    if (dateFrom || dateTo) {
      matchStage.completedAt = {};
      if (dateFrom) {
        matchStage.completedAt.$gte = new Date(dateFrom);
      }
      if (dateTo) {
        matchStage.completedAt.$lte = new Date(dateTo);
      }
    }

    const pageNumber = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 10, 1), 50);
    const skip = (pageNumber - 1) * pageSize;

    const pipeline = [
      { $match: matchStage },
      { $sort: { completedAt: -1 } },
      {
        $group: {
          _id: '$customerId',
          customerName: { $first: '$customerName' },
          customerEmail: { $first: '$customerEmail' },
          customerPhone: { $first: '$customerPhone' },
          customerAvatar: { $first: '$customerAvatar' },
          totalVisits: { $sum: 1 },
          totalSpent: { $sum: { $ifNull: ['$pricing.totalAmount', 0] } },
          lastVisitDate: { $first: '$completedAt' },
          promotionEligible: { $max: { $cond: ['$isPromotionEligible', true, false] } },
          hasExtraCharge: { $max: { $cond: [{ $gt: [{ $size: { $ifNull: ['$pricing.additionalCharges', []] } }, 0] }, true, false] } }
        }
      }
    ];

    const visitsThreshold = minVisits ? parseInt(minVisits, 10) : null;
    if (visitsThreshold) {
      pipeline.push({
        $match: {
          totalVisits: { $gte: visitsThreshold }
        }
      });
    }

    const promotionFilter = promotionEligible === 'true' ? true : promotionEligible === 'false' ? false : null;
    if (promotionFilter !== null) {
      pipeline.push({
        $match: {
          promotionEligible: promotionFilter
        }
      });
    }

    const extraChargeFilter = hasExtraCharge === 'true' ? true : hasExtraCharge === 'false' ? false : null;
    if (extraChargeFilter !== null) {
      pipeline.push({
        $match: {
          hasExtraCharge: extraChargeFilter
        }
      });
    }

    pipeline.push({ $sort: { lastVisitDate: -1 } });
    pipeline.push({ $addFields: { customerId: '$_id' } });
    
    pipeline.push({
      $lookup: {
        from: 'users',
        localField: 'customerId',
        foreignField: '_id',
        as: 'customerUserData'
      }
    });
    
    pipeline.push({
      $addFields: {
        customerAvatar: {
          $ifNull: [
            '$customerAvatar',
            { $arrayElemAt: ['$customerUserData.avatar', 0] }
          ]
        }
      }
    });
    
    pipeline.push({
      $project: {
        customerUserData: 0
      }
    });

    const aggregation = await BookingHistory.aggregate([
      ...pipeline,
      {
        $facet: {
          data: [
            { $skip: skip },
            { $limit: pageSize }
          ],
          total: [
            { $count: 'count' }
          ]
        }
      }
    ]);

    const data = aggregation[0]?.data || [];
    const total = aggregation[0]?.total?.[0]?.count || 0;
    const totalPages = Math.max(Math.ceil(total / pageSize), 1);

    for (const customer of data) {
      const recentHistories = await BookingHistory.find({ customerId: customer._id })
        .sort({ completedAt: -1 })
        .limit(5)
        .select('_id bookingId bookingNumber petName petType petBreed petPhoto checkInDate checkOutDate numberOfNights pricing paymentStatus paymentMethod visitNumber isPromotionEligible roomNumber roomType specialNotes completedAt')
        .lean();
      
      customer.histories = recentHistories;
    }

    res.json({
      success: true,
      data,
      pagination: {
        page: pageNumber,
        limit: pageSize,
        total,
        pages: totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching booking history overview:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load booking history'
    });
  }
});

/*6 */
router.get('/booking-history/:historyId', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { historyId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(historyId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid history ID'
      });
    }

    const history = await BookingHistory.findById(historyId)
      .populate('customerId', 'displayName email phone avatar bookingStats')
      .populate('petId', 'name type species weight petImage')
      .populate('roomId', 'zoneName dailyRate capacity')
      .populate('bookingId');

    if (!history) {
      return res.status(404).json({
        success: false,
        message: 'History not found'
      });
    }

    const historyData = history.toObject();
    if (!historyData.customerAvatar && historyData.customerId?.avatar) {
      historyData.customerAvatar = historyData.customerId.avatar;
    }

    if (historyData.pricing?.additionalCharges) {
      historyData.additionalCharges = historyData.pricing.additionalCharges;
    }

    res.json({
      success: true,
      data: historyData
    });
  } catch (error) {
    console.error('Error fetching history detail:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load history detail'
    });
  }
});

/*7 */
router.get('/customers/:customerId/history', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { customerId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid customer ID'
      });
    }

    const customer = await User.findById(customerId)
      .select('displayName username email phone bookingStats');

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: 'Customer not found'
      });
    }

    const history = await BookingHistory.find({ customerId: new mongoose.Types.ObjectId(customerId) })
      .sort({ completedAt: -1 })
      .lean();

    const totalRevenue = history.reduce((sum, record) => sum + (record.pricing?.totalAmount || 0), 0);

    res.json({
      success: true,
      data: {
        customer: {
          _id: customer._id,
          name: customer.displayName || customer.username || customer.email,
          email: customer.email,
          phone: customer.phone,
          bookingStats: customer.bookingStats
        },
        bookingHistory: history,
        totalRevenue
      }
    });
  } catch (error) {
    console.error('Error fetching customer history:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load customer history'
    });
  }
});

/*8 */
router.get('/customers/promotion-eligible', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const customers = await User.find({
      role: 'user',
      'bookingStats.isPromotionEligible': true
    })
      .select('displayName username email phone bookingStats')
      .sort({ 'bookingStats.lastVisitDate': -1 })
      .lean();

    res.json({
      success: true,
      data: {
        customers: customers.map(customer => ({
          _id: customer._id,
          name: customer.displayName || customer.username || customer.email,
          email: customer.email,
          phone: customer.phone,
          bookingStats: customer.bookingStats
        })),
        count: customers.length
      }
    });
  } catch (error) {
    console.error('Error fetching promotion eligible customers:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load promotion eligible customers'
    });
  }
});

// /*9 ดูคนที่ค้างชำระเงินในระบบ */
// router.get('/outstanding-payments', authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
//   try {
//     const outstandingBookings = await Booking.aggregate([
//       {
//         $match: {
//           status: { $ne: 'cancelled' },
//           $or: [
//             { paymentStatus: 'pending' },
//             { 'additionalCharges.status': 'pending' }
//           ]
//         }
//       },
//       {
//         $lookup: {
//           from: 'users',
//           localField: 'customer',
//           foreignField: '_id',
//           as: 'customerData'
//         }
//       },
//       {
//         $lookup: {
//           from: 'pets',
//           localField: 'pet',
//           foreignField: '_id',
//           as: 'petData'
//         }
//       },
//       {
//         $unwind: { path: '$customerData', preserveNullAndEmptyArrays: true }
//       },
//       {
//         $unwind: { path: '$petData', preserveNullAndEmptyArrays: true }
//       },
//       {
//         $addFields: {
//           pendingAdditionalCharges: {
//             $reduce: {
//               input: '$additionalCharges',
//               initialValue: 0,
//               in: {
//                 $add: [
//                   '$$value',
//                   {
//                     $cond: [
//                       { $eq: ['$$this.status', 'pending'] },
//                       { $ifNull: ['$$this.amount', 0] },
//                       0
//                     ]
//                   }
//                 ]
//               }
//             }
//           }
//         }
//       },
//       { $sort: { createdAt: -1 } }
//     ]);

//     const summary = {
//       totalOutstanding: outstandingBookings.length,
//       bookingPaymentsPending: outstandingBookings.filter(b => b.paymentStatus === 'pending').length,
//       additionalChargesPending: outstandingBookings.filter(b => b.pendingAdditionalCharges > 0).length
//     };

//     const details = outstandingBookings.map(booking => ({
//       bookingId: booking._id,
//       customer: {
//         _id: booking.customerData?._id,
//         displayName: booking.customerData?.displayName,
//         username: booking.customerData?.username,
//         email: booking.customerData?.email,
//         phone: booking.customerData?.phone
//       },
//       pet: {
//         _id: booking.petData?._id,
//         name: booking.petData?.name,
//         type: booking.petData?.type
//       },
//       checkInDate: booking.checkInDate,
//       checkOutDate: booking.checkOutDate,
//       totalPrice: booking.totalPrice,
//       paymentStatus: booking.paymentStatus,
//       bookingStatus: booking.status,
//       pendingAdditionalCharges: booking.pendingAdditionalCharges,
//       hasUnpaidBaseAmount: booking.paymentStatus === 'pending',
//       hasUnpaidAdditionalCharges: booking.pendingAdditionalCharges > 0
//     }));

//     res.json({
//       success: true,
//       data: {
//         summary,
//         details
//       }
//     });
//   } catch (error) {
//     console.error('Error fetching outstanding payments:', error);
//     res.status(500).json({
//       success: false,
//       message: 'Failed to fetch outstanding payments',
//       error: error.message
//     });
//   }
// });

// /*10 ใช้สำหรับเคลียร์การชําระเงิน */ 
// router.post('/outstanding-payments/clear', authenticateToken, authorizeRole('admin'), async (req, res) => {
//   try {
//     const { bookingIds, clearAll = false } = req.body;

//     if (!clearAll && (!bookingIds || !Array.isArray(bookingIds) || bookingIds.length === 0)) {
//       return res.status(400).json({
//         success: false,
//         message: 'Provide bookingIds array or set clearAll to true'
//       });
//     }

//     let filter = { status: { $ne: 'cancelled' } };
    
//     if (clearAll) {
//       filter.$or = [
//         { paymentStatus: 'pending' },
//         { 'additionalCharges.status': 'pending' }
//       ];
//     } else {
//       filter._id = { $in: bookingIds.map(id => new mongoose.Types.ObjectId(id)) };
//     }

//     const updatedBookings = await Booking.updateMany(
//       filter,
//       [
//         {
//           $set: {
//             paymentStatus: 'paid',
//             additionalCharges: {
//               $map: {
//                 input: '$additionalCharges',
//                 as: 'charge',
//                 in: {
//                   $mergeObjects: [
//                     '$$charge',
//                     {
//                       status: 'paid',
//                       paidAt: new Date(),
//                       paidBy: new mongoose.Types.ObjectId(req.user.userId)
//                     }
//                   ]
//                 }
//               }
//             }
//           }
//         }
//       ]
//     );

//     res.json({
//       success: true,
//       message: `Cleared outstanding payments for ${updatedBookings.modifiedCount} booking(s)`,
//       data: {
//         modifiedCount: updatedBookings.modifiedCount,
//         clearedBy: req.user.userId,
//         clearedAt: new Date()
//       }
//     });
//   } catch (error) {
//     console.error('Error clearing outstanding payments:', error);
//     res.status(500).json({
//       success: false,
//       message: 'Failed to clear outstanding payments',
//       error: error.message
//     });
//   }
// });

module.exports = router;