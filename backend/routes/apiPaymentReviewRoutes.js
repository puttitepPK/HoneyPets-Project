const express = require("express");
const mongoose = require('mongoose');
const router = express.Router();
const { authenticateToken, authorizeRole } = require("../middleware/authMiddleware");
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
// const Review = require('../models/Review'); ลบไปแล้ว
const User = require('../models/User');
const Pet = require('../models/Pet');
const Promotion = require('../models/Promotion');
const Notification = require('../models/Notification');
const { emitNotification } = require("../socketConfig");

// ==================== PAYMENT ROUTES ====================

// 🆕 Simulate payment (for online booking system - full payment 100%)
// 1
router.post("/payments/simulate", authenticateToken, async (req, res) => {
  try {
    const { bookingId, amount, method, promotionId } = req.body;
    
    if (!bookingId || !amount || !method) {
      return res.status(400).json({ 
        success: false, 
        message: "Missing required fields: bookingId, amount, method" 
      });
    }
    
    const booking = await Booking.findById(bookingId)
      .populate('customer', 'username displayName email')
      .populate('pet', 'name type');
    
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    if (!booking.pet) {
      return res.status(400).json({ success: false, message: "Pet information not found for this booking" });
    }

    if (!booking.customer) {
      return res.status(400).json({ success: false, message: "Customer information not found for this booking" });
    }
    
    // ตรวจสอบสิทธิ์ - เฉพาะเจ้าของการจองเท่านั้น
    if (booking.customer._id.toString() !== req.user.userId) {
      return res.status(403).json({ success: false, message: "Access denied - not booking owner" });
    }
    
    // ตรวจสอบว่าการจองยังไม่ได้ชำระเงิน
    if (booking.paymentStatus === 'paid') {
      return res.status(400).json({ success: false, message: "Booking already paid" });
    }

    // Handle promotion if provided
    let appliedPromotion = null;
    let finalAmount = parseFloat(amount) || booking.totalPrice;
    let discountAmount = 0;
    
    if (promotionId) {
      const promotion = await Promotion.findById(promotionId);
      if (promotion) {
        // Validate promotion
        if (!promotion.isActive || promotion.isExpired()) {
          return res.status(400).json({ success: false, message: "Promotion is not valid" });
        }
        
        const userAssignment = promotion.assignedUsers.find(
          u => u.userId.toString() === booking.customer._id.toString()
        );
        
        if (!userAssignment || userAssignment.isUsed) {
          return res.status(400).json({ success: false, message: "You cannot use this promotion" });
        }
        
        // Calculate discount
        const originalPrice = booking.totalPrice;
        discountAmount = Math.round((originalPrice * promotion.discountPercentage) / 100);
        finalAmount = Math.max(0, originalPrice - discountAmount);
        
        appliedPromotion = {
          promotionId: promotion._id,
          promotionName: promotion.name,
          discountPercentage: promotion.discountPercentage,
          discountAmount,
          appliedAt: new Date()
        };
      }
    }
    
    // สร้าง Payment record
    const payment = new Payment({
      booking: bookingId,
      customer: booking.customer._id,
      amount: finalAmount,
      method, // qr-promptpay, bank-transfer, credit-card, cash
      channel: 'online',
      status: 'completed', // สำหรับการจำลอง - ยอมรับว่าชำระเงินแล้ว
      paidAt: new Date()
    });
    
    await payment.save();
    
    // 🆕 อัพเดต booking - ตั้ง paymentStatus เป็น paid เท่านั้น status ยังคง pending
    booking.payment = payment._id;
    booking.paymentStatus = 'paid';
    booking.originalPrice = booking.totalPrice;
    booking.finalPrice = finalAmount;
    
    if (appliedPromotion) {
      booking.appliedPromotion = appliedPromotion;
      // Mark promotion as used
      if (promotionId) {
        const promotion = await Promotion.findById(promotionId);
        if (promotion) {
          await promotion.usePromotion(booking.customer._id, bookingId);
        }
      }
    }
    
    // ❌ ไม่เปลี่ยน status - ยังคงเป็น 'pending' รอการอนุมัติจากแอดมิน
    await booking.save();
    
    const customerId = booking.customer._id.toString();

    try {
      const adminStaffUsers = await User.findActiveStaff();
      const adminStaffIds = adminStaffUsers.map(u => u._id);

      if (adminStaffIds.length > 0) {
        const notificationTitle = "💳 ชำระเงินการจองสัตว์เลี้ยง";
        let notificationMessage = `${booking.customer.displayName || booking.customer.username} ได้ชำระเงินจำนวน ฿${finalAmount} สำหรับการจองสัตว์เลี้ยง "${booking.pet?.name || 'N/A'}"\n\nวิธีชำระ: ${method}\nรหัสการจอง: ${booking._id.toString().slice(-8).toUpperCase()}`;
        
        if (appliedPromotion) {
          notificationMessage += `\n\n🎉 โปรโมชั่นที่ใช้: ${appliedPromotion.promotionName} (${appliedPromotion.discountPercentage}%)\nส่วนลด: ฿${appliedPromotion.discountAmount}`;
        }

        const notifications = await Notification.insertMany(
          adminStaffIds.map(userId => ({
            user: userId,
            type: "payment_received",
            title: notificationTitle,
            message: notificationMessage,
            relatedData: {
              booking: booking._id,
              payment: payment._id,
              pet: booking.pet._id,
            },
            channels: ["in-app"],
            priority: "high",
            actionUrl: `/admin/bookings/${booking._id}`,
          }))
        );

        const notificationsByUser = new Map(
          notifications.map(notification => [notification.user.toString(), notification])
        );

        adminStaffIds.forEach(userId => {
          const insertedNotification = notificationsByUser.get(userId.toString());
          if (!insertedNotification) {
            return;
          }

          emitNotification(userId, {
            _id: insertedNotification._id,
            type: insertedNotification.type,
            title: insertedNotification.title,
            message: insertedNotification.message,
            relatedData: insertedNotification.relatedData,
            actionUrl: insertedNotification.actionUrl,
            priority: insertedNotification.priority,
            read: insertedNotification.read,
            createdAt: insertedNotification.createdAt,
            bookingId: booking._id,
            paymentId: payment._id,
            petName: booking.pet?.name || 'N/A',
            amount: finalAmount,
            customerName: booking.customer.displayName || booking.customer.username,
          });
        });

        console.log(`✅ Payment notifications sent to ${adminStaffIds.length} staff members`);
      }
    } catch (notificationError) {
      console.error("Error creating payment notification for admin/staff:", notificationError);
    }

    try {
      await Notification.create({
        user: booking.customer._id,
        type: "payment_completed",
        title: "💳 ชำระเงินสำเร็จ",
        message: `ชำระเงินสำเร็จ! การจองสัตว์เลี้ยง ${booking.pet?.name || 'N/A'} รอการอนุมัติจากแอดมิน\n\nจำนวนเงิน: ฿${finalAmount}`,
        relatedData: {
          booking: booking._id,
          payment: payment._id,
        },
        channels: ["in-app"],
        priority: "high",
        actionUrl: `/bookings/${booking._id}`,
      });

      emitNotification(customerId, {
        type: "payment_completed",
        title: "💳 ชำระเงินสำเร็จ",
        message: `ชำระเงินสำเร็จ! การจองสัตว์เลี้ยง ${booking.pet?.name || 'N/A'} รอการอนุมัติจากแอดมิน\n\nจำนวนเงิน: ฿${finalAmount}`,
        bookingId: booking._id,
        petName: booking.pet?.name || 'N/A',
        amount: finalAmount,
        paymentStatus: "paid",
        read: false,
        createdAt: new Date(),
      });
      console.log(`✅ Payment confirmation notification sent to customer ${customerId}`);
    } catch (customerNotifError) {
      console.error("Error creating customer notification:", customerNotifError);
    }
    
    res.status(201).json({
      success: true,
      message: "Payment simulated successfully - waiting for admin approval",
      data: { 
        payment,
        booking: {
          _id: booking._id,
          paymentStatus: booking.paymentStatus, // 'paid'
          status: booking.status, // 'pending' (unchanged)
          totalPrice: booking.totalPrice
        }
      }
    });
  } catch (error) {
    console.error('Error simulating payment:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to simulate payment",
      error: error.message 
    });
  }
});

// สร้างการชำระเงิน
// 2
router.post("/payments", authenticateToken, async (req, res) => {
  try {
    const { bookingId, amount, method, paymentProof, channel = 'online' } = req.body;
    
    const booking = await Booking.findById(bookingId);
    if (!booking) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    
    // ตรวจสอบสิทธิ์
    if (req.user.role === 'user' && booking.customer.toString() !== req.user.userId) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }
    
    const payment = new Payment({
      booking: bookingId,
      customer: booking.customer,
      amount: amount || booking.totalPrice,
      method,
      paymentProof,
      channel,
      status: method === 'cash' ? 'completed' : 'pending',
      receivedBy: req.user.role !== 'user' ? req.user.userId : null,
      paidAt: method === 'cash' ? new Date() : null
    });
    
    await payment.save();
    
    const pet = await Pet.findById(booking.pet).select('name');
    const customer = await User.findById(booking.customer).select('displayName username');

    // อัพเดต booking
    booking.payment = payment._id;
    if (payment.status === 'completed') {
      booking.paymentStatus = 'paid';
      // ❌ ไม่เปลี่ยน status - ยังคงเป็น 'pending' รอการอนุมัติจากแอดมิน
      // booking.status = 'confirmed'; // ❌ REMOVED - admin only changes this
    }
    await booking.save();

    if (payment.status === 'completed') {
      try {
        const adminStaffUsers = await User.findActiveStaff();
        const adminStaffIds = adminStaffUsers.map(u => u._id);

        if (adminStaffIds.length > 0) {
          const notificationTitle = "💳 ชำระเงินการจองสัตว์เลี้ยง";
          const notificationMessage = `${customer?.displayName || customer?.username} ได้ชำระเงินจำนวน ฿${payment.amount} สำหรับการจองสัตว์เลี้ยง "${pet?.name}"\n\nวิธีชำระ: ${method}\nรหัสการจอง: ${booking._id.toString().slice(-8).toUpperCase()}`;

          const notifications = await Notification.insertMany(
            adminStaffIds.map(userId => ({
              user: userId,
              type: "payment_received",
              title: notificationTitle,
              message: notificationMessage,
              relatedData: {
                booking: booking._id,
                payment: payment._id,
                pet: booking.pet,
              },
              channels: ["in-app"],
              priority: "high",
              actionUrl: `/admin/bookings/${booking._id}`,
            }))
          );

          const notificationsByUser = new Map(
            notifications.map(notification => [notification.user.toString(), notification])
          );

          adminStaffIds.forEach(userId => {
            const insertedNotification = notificationsByUser.get(userId.toString());
            if (!insertedNotification) {
              return;
            }

            emitNotification(userId, {
              _id: insertedNotification._id,
              type: insertedNotification.type,
              title: insertedNotification.title,
              message: insertedNotification.message,
              relatedData: insertedNotification.relatedData,
              actionUrl: insertedNotification.actionUrl,
              priority: insertedNotification.priority,
              read: insertedNotification.read,
              createdAt: insertedNotification.createdAt,
              bookingId: booking._id,
              paymentId: payment._id,
              petName: pet?.name,
              amount: payment.amount,
              customerName: customer?.displayName || customer?.username,
            });
          });

          console.log(`✅ Payment notifications sent to ${adminStaffIds.length} staff members`);
        }
      } catch (notificationError) {
        console.error("Error creating payment notification for admin/staff:", notificationError);
      }
    }

    try {
      const notifType = payment.status === 'completed' ? "payment_completed" : "payment_pending";
      const notifTitle = payment.status === 'completed' ? "💳 ชำระเงินสำเร็จ" : "⏳ รอการยืนยันชำระเงิน";
      const notifMessage = payment.status === 'completed' 
        ? `ชำระเงินสำเร็จ! การจองสัตว์เลี้ยง ${pet?.name} รอการอนุมัติจากแอดมิน\n\nจำนวนเงิน: ฿${payment.amount}`
        : `ส่งใบสลิปชำระเงินสำเร็จ การจองสัตว์เลี้ยง ${pet?.name} รอการยืนยันจากแอดมิน\n\nจำนวนเงิน: ฿${payment.amount}`;

      await Notification.create({
        user: booking.customer,
        type: notifType,
        title: notifTitle,
        message: notifMessage,
        relatedData: {
          booking: booking._id,
          payment: payment._id,
        },
        channels: ["in-app"],
        priority: "high",
        actionUrl: `/bookings/${booking._id}`,
      });

      emitNotification(booking.customer.toString(), {
        type: notifType,
        title: notifTitle,
        message: notifMessage,
        bookingId: booking._id,
        petName: pet?.name,
        amount: payment.amount,
        paymentStatus: payment.status,
        read: false,
        createdAt: new Date(),
      });
      console.log(`✅ Payment notification sent to customer`);
    } catch (customerNotifError) {
      console.error("Error creating customer notification:", customerNotifError);
    }
    
    res.status(201).json({
      success: true,
      message: "Payment created successfully",
      data: { payment }
    });
  } catch (error) {
    console.error('Error creating payment:', error);
    res.status(500).json({ success: false, message: "Failed to create payment" });
  }
});

// 3
router.post("/payments/additional-charges", authenticateToken, async (req, res) => {
  try {
    const { bookingId, chargeIds, method = 'online' } = req.body;

    if (!bookingId || !Array.isArray(chargeIds) || chargeIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "bookingId, chargeIds, and method are required"
      });
    }

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const normalizedChargeIds = chargeIds.filter(id => mongoose.Types.ObjectId.isValid(id));
    if (normalizedChargeIds.length !== chargeIds.length) {
      return res.status(400).json({
        success: false,
        message: "One or more charge IDs are invalid"
      });
    }

    const allowedMethods = ['cash', 'credit-card', 'debit-card', 'qr-promptpay', 'bank-transfer', 'online'];
    if (!allowedMethods.includes(method)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method"
      });
    }

    const booking = await Booking.findById(bookingId)
      .populate('customer', 'displayName username email')
      .populate('pet', 'name type');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const bookingCustomerId = booking.customer?._id ? booking.customer._id.toString() : booking.customer?.toString();
    if (req.user.role === 'user' && bookingCustomerId !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    const targetCharges = normalizedChargeIds.map(chargeId => booking.additionalCharges.id(chargeId)).filter(Boolean);
    if (targetCharges.length !== normalizedChargeIds.length) {
      return res.status(404).json({
        success: false,
        message: "Charge not found"
      });
    }

    const invalidCharge = targetCharges.find(charge => charge.status !== 'pending');
    if (invalidCharge) {
      return res.status(400).json({
        success: false,
        message: "Only pending charges can be paid"
      });
    }

    const totalAmount = targetCharges.reduce((sum, charge) => {
      const value = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
      return sum + value;
    }, 0);

    if (totalAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Charge amount must be greater than zero"
      });
    }

    const payment = new Payment({
      booking: booking._id,
      customer: booking.customer?._id || booking.customer,
      amount: totalAmount,
      type: 'additional_charges',
      method,
      status: 'completed',
      channel: 'online',
      paidAt: new Date(),
      notes: `Additional charges payment for ${normalizedChargeIds.join(',')}`
    });

    await payment.save();

    const now = new Date();
    targetCharges.forEach(charge => {
      charge.status = 'paid';
      charge.paidAt = now;
      charge.paidBy = req.user.userId;
      charge.updatedAt = now;
    });

    await booking.save();
    await booking.populate([
      { path: 'additionalCharges.createdBy', select: 'displayName username role' },
      { path: 'additionalCharges.reviewedBy', select: 'displayName username role' },
      { path: 'additionalCharges.paidBy', select: 'displayName username role' }
    ]);

    try {
      const adminStaffUsers = await User.findActiveStaff();
      const adminStaffIds = adminStaffUsers.map(user => user._id);
      if (adminStaffIds.length > 0) {
        const notificationTitle = "💳 Additional charges paid";
        const notificationMessage = `${booking.customer?.displayName || booking.customer?.username || 'Customer'} paid ฿${totalAmount} for additional charges on booking ${booking._id.toString().slice(-8).toUpperCase()}`;
        const notifications = await Notification.insertMany(
          adminStaffIds.map(userId => ({
            user: userId,
            type: "additional_charge_paid",
            title: notificationTitle,
            message: notificationMessage,
            relatedData: {
              booking: booking._id,
              payment: payment._id,
              pet: booking.pet?._id || booking.pet
            },
            channels: ["in-app"],
            priority: "medium",
            actionUrl: `/admin/bookings/${booking._id}`
          }))
        );
        const notificationsByUser = new Map(notifications.map(notification => [notification.user.toString(), notification]));
        adminStaffIds.forEach(userId => {
          const insertedNotification = notificationsByUser.get(userId.toString());
          if (!insertedNotification) {
            return;
          }
          emitNotification(userId, {
            _id: insertedNotification._id,
            type: insertedNotification.type,
            title: insertedNotification.title,
            message: insertedNotification.message,
            relatedData: insertedNotification.relatedData,
            actionUrl: insertedNotification.actionUrl,
            priority: insertedNotification.priority,
            read: insertedNotification.read,
            createdAt: insertedNotification.createdAt,
            bookingId: booking._id,
            paymentId: payment._id,
            amount: totalAmount
          });
        });
      }
    } catch (notificationError) {
      console.error("Error notifying staff about additional charge payment:", notificationError);
    }

    try {
      await Notification.create({
        user: booking.customer?._id || booking.customer,
        type: "additional_charge_paid",
        title: "💳 Additional charges paid",
        message: `Payment received for additional charges ฿${totalAmount}`,
        relatedData: {
          booking: booking._id,
          payment: payment._id
        },
        channels: ["in-app"],
        priority: "medium",
        actionUrl: `/bookings/${booking._id}`
      });

      emitNotification((booking.customer?._id || booking.customer).toString(), {
        type: "additional_charge_paid",
        title: "💳 Additional charges paid",
        message: `Payment received for additional charges ฿${totalAmount}`,
        bookingId: booking._id,
        paymentId: payment._id,
        read: false,
        createdAt: new Date()
      });
    } catch (customerNotificationError) {
      console.error("Error notifying customer about additional charge payment:", customerNotificationError);
    }

    res.status(201).json({
      success: true,
      message: "Additional charges paid successfully",
      data: {
        payment,
        booking: {
          _id: booking._id,
          additionalCharges: booking.additionalCharges,
          summary: booking.additionalChargesSummary,
          outstandingBalance: booking.outstandingBalance
        }
      }
    });
  } catch (error) {
    console.error('Error paying additional charges:', error);
    res.status(500).json({
      success: false,
      message: "Failed to process additional charges payment"
    });
  }
});

// ดูประวัติการชำระเงิน
// 4
router.get("/payments", authenticateToken, async (req, res) => {
  try {
    const filter = {};
    
    if (req.user.role === 'user') {
      filter.customer = req.user.userId;
    }
    
    const { status, startDate, endDate } = req.query;
    if (status) filter.status = status;
    if (startDate || endDate) {
      filter.paidAt = {};
      if (startDate) filter.paidAt.$gte = new Date(startDate);
      if (endDate) filter.paidAt.$lte = new Date(endDate);
    }
    
    const payments = await Payment.find(filter)
      .populate('booking')
      .populate('customer', 'username displayName')
      .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      data: { payments, total: payments.length }
    });
  } catch (error) {
    console.error('Error fetching payments:', error);
    res.status(500).json({ success: false, message: "Failed to fetch payments" });
  }
});

// อัพเดตสถานะการชำระเงิน
// 5
router.put("/payments/:id/confirm", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('booking')
      .populate('customer', 'displayName username');
    
    if (!payment) {
      return res.status(404).json({ success: false, message: "Payment not found" });
    }
    
    const wasCompleted = payment.status === 'completed';
    payment.status = 'completed';
    payment.paidAt = new Date();
    payment.receivedBy = req.user.userId;
    await payment.save();
    
    const booking = await Booking.findByIdAndUpdate(payment.booking, { paymentStatus: 'paid' }, { new: true })
      .populate('pet', 'name');

    if (!wasCompleted) {
      try {
        await Notification.create({
          user: payment.customer._id,
          type: "payment_confirmed",
          title: "✅ ยืนยันการชำระเงินสำเร็จ",
          message: `ยืนยันการชำระเงินสำเร็จแล้ว สำหรับการจองสัตว์เลี้ยง ${booking?.pet?.name}\n\nจำนวนเงิน: ฿${payment.amount}\n\nรอการอนุมัติจากแอดมิน`,
          relatedData: {
            booking: payment.booking._id,
            payment: payment._id,
          },
          channels: ["in-app"],
          priority: "high",
          actionUrl: `/bookings/${payment.booking._id}`,
        });

        emitNotification(payment.customer._id.toString(), {
          type: "payment_confirmed",
          title: "✅ ยืนยันการชำระเงินสำเร็จ",
          message: `ยืนยันการชำระเงินสำเร็จแล้ว สำหรับการจองสัตว์เลี้ยง ${booking?.pet?.name}\n\nจำนวนเงิน: ฿${payment.amount}`,
          bookingId: payment.booking._id,
          petName: booking?.pet?.name,
          amount: payment.amount,
          read: false,
          createdAt: new Date(),
        });
        console.log(`✅ Payment confirmation notification sent to customer`);
      } catch (customerNotifError) {
        console.error("Error creating customer notification:", customerNotifError);
      }
    }
    
    res.json({
      success: true,
      message: "Payment confirmed",
      data: { payment }
    });
  } catch (error) {
    console.error('Error confirming payment:', error);
    res.status(500).json({ success: false, message: "Failed to confirm payment" });
  }
});

// ==================== REVIEW ROUTES (ไม่ได้ใช้) ====================

// // สร้างรีวิว
// router.post("/reviews", authenticateToken, async (req, res) => {
//   try {
//     const { bookingId, rating, comment, photos, isAnonymous } = req.body;
    
//     const booking = await Booking.findById(bookingId)
//       .populate('pet');
    
//     if (!booking) {
//       return res.status(404).json({ success: false, message: "Booking not found" });
//     }
    
//     if (booking.customer.toString() !== req.user.userId) {
//       return res.status(403).json({ success: false, message: "Access denied" });
//     }
    
//     if (booking.status !== 'checked-out') {
//       return res.status(400).json({ success: false, message: "Can only review completed bookings" });
//     }
    
//     // ตรวจสอบว่ารีวิวแล้วหรือยัง
//     const existingReview = await Review.findOne({ booking: bookingId });
//     if (existingReview) {
//       return res.status(400).json({ success: false, message: "Already reviewed this booking" });
//     }
    
//     const review = new Review({
//       booking: bookingId,
//       customer: req.user.userId,
//       pet: booking.pet._id,
//       rating,
//       comment,
//       photos,
//       isAnonymous,
//       status: 'approved' // Auto-approve for now
//     });
    
//     await review.save();
    
//     res.status(201).json({
//       success: true,
//       message: "Review created successfully",
//       data: { review }
//     });
//   } catch (error) {
//     console.error('Error creating review:', error);
//     res.status(500).json({ success: false, message: "Failed to create review" });
//   }
// });

// // ดูรีวิวทั้งหมด
// router.get("/reviews", async (req, res) => {
//   try {
//     const { status = 'approved', limit = 20 } = req.query;
    
//     const reviews = await Review.find({ status })
//       .populate('customer', 'username displayName avatar')
//       .populate('pet', 'name type')
//       .sort({ createdAt: -1 })
//       .limit(parseInt(limit));
    
//     const stats = await Review.calculateAverageRating();
    
//     res.json({
//       success: true,
//       data: { reviews, stats }
//     });
//   } catch (error) {
//     console.error('Error fetching reviews:', error);
//     res.status(500).json({ success: false, message: "Failed to fetch reviews" });
//   }
// });

// // ตอบกลับรีวิว (Admin only)
// router.put("/reviews/:id/response", authenticateToken, authorizeRole('admin'), async (req, res) => {
//   try {
//     const { text } = req.body;
    
//     const review = await Review.findById(req.params.id);
//     if (!review) {
//       return res.status(404).json({ success: false, message: "Review not found" });
//     }
    
//     await review.addResponse(text, req.user.userId);
    
//     res.json({
//       success: true,
//       message: "Response added successfully",
//       data: { review }
//     });
//   } catch (error) {
//     console.error('Error adding response:', error);
//     res.status(500).json({ success: false, message: "Failed to add response" });
//   }
// });

// ==================== REPORT ROUTES ====================


// Dashboard สถิติ (Staff/Admin only)
// 6
router.get("/reports/dashboard", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    // สถิติการจอง
    const totalBookings = await Booking.countDocuments();
    const pendingBookings = await Booking.countDocuments({ status: 'pending' });
    const activeBookings = await Booking.countDocuments({ 
      status: 'checked-in',
      checkOutDate: { $gte: today }
    });
    
    // Check-in วันนี้
    const todayCheckIns = await Booking.countDocuments({
      checkInDate: { $gte: today, $lt: tomorrow }
    });
    
    // Check-out วันนี้
    const todayCheckOuts = await Booking.countDocuments({
      checkOutDate: { $gte: today, $lt: tomorrow },
      status: 'checked-in'
    });
    
    // สถิติรายได้
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const revenue = await Payment.calculateTotalRevenue(thisMonth, today);
    
    // สถิติลูกค้า
    const totalCustomers = await User.countDocuments({ role: 'user' });
    const totalPets = await Pet.countDocuments();
    
    res.json({
      success: true,
      data: {
        bookings: {
          total: totalBookings,
          pending: pendingBookings,
          active: activeBookings,
          todayCheckIns,
          todayCheckOuts
        },
        revenue: {
          thisMonth: revenue.total,
          transactions: revenue.count
        },
        customers: {
          total: totalCustomers,
          pets: totalPets
        }
      }
    });
  } catch (error) {
    console.error('Error fetching dashboard:', error);
    res.status(500).json({ success: false, message: "Failed to fetch dashboard" });
  }
});

// Admin Dashboard Statistics
// 7
router.get("/reports/admin-dashboard", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const firstDayOfNextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
    
    // Total Bookings
    const totalBookings = await Booking.countDocuments();
    
    // Latest 5 bookings
    const latestBookings = await Booking.find()
      .populate('customer', 'username displayName')
      .populate('pet', 'name type')
      .sort({ createdAt: -1 })
      .limit(5);
    
    // Monthly Revenue (this month) - Exclude additional_charges type
    const monthlyRevenue = await Payment.aggregate([
      {
        $match: {
          status: { $in: ['completed', 'refunded'] },
          paidAt: { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth },
          type: { $ne: 'additional_charges' }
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
    
    // Monthly additional charges (paid)
    const monthlyAdditionalCharges = await Booking.aggregate([
      {
        $match: {
          'additionalCharges.paidAt': { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth },
          'additionalCharges.status': 'paid'
        }
      },
      {
        $unwind: '$additionalCharges'
      },
      {
        $match: {
          'additionalCharges.paidAt': { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth },
          'additionalCharges.status': 'paid'
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$additionalCharges.amount' },
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Monthly Revenue by Day (for graph) - Base Payments - Exclude additional_charges type
    const dailyRevenuePayments = await Payment.aggregate([
      {
        $match: {
          status: { $in: ['completed', 'refunded'] },
          paidAt: { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth },
          type: { $ne: 'additional_charges' }
        }
      },
      {
        $group: {
          _id: { 
            $dayOfMonth: {
              date: '$paidAt',
              timezone: 'Asia/Bangkok'
            }
          },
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
      },
      {
        $sort: { _id: 1 }
      }
    ]);
    
    // Monthly Revenue by Day - Additional Charges
    const dailyRevenueCharges = await Booking.aggregate([
      {
        $match: {
          'additionalCharges.paidAt': { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth },
          'additionalCharges.status': 'paid'
        }
      },
      {
        $unwind: '$additionalCharges'
      },
      {
        $match: {
          'additionalCharges.paidAt': { $gte: firstDayOfMonth, $lt: firstDayOfNextMonth },
          'additionalCharges.status': 'paid'
        }
      },
      {
        $group: {
          _id: { 
            $dayOfMonth: {
              date: '$additionalCharges.paidAt',
              timezone: 'Asia/Bangkok'
            }
          },
          total: { $sum: '$additionalCharges.amount' },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { _id: 1 }
      }
    ]);
    
    // Merge daily revenue from both sources
    const dailyRevenueMap = new Map();
    dailyRevenuePayments.forEach(day => {
      dailyRevenueMap.set(day._id, { 
        day: day._id, 
        total: day.total, 
        count: day.count,
        basePayments: day.total,
        additionalCharges: 0
      });
    });
    dailyRevenueCharges.forEach(day => {
      if (dailyRevenueMap.has(day._id)) {
        const existing = dailyRevenueMap.get(day._id);
        existing.total += day.total;
        existing.additionalCharges = day.total;
      } else {
        dailyRevenueMap.set(day._id, {
          day: day._id,
          total: day.total,
          count: day.count,
          basePayments: 0,
          additionalCharges: day.total
        });
      }
    });
    const dailyRevenue = Array.from(dailyRevenueMap.values()).sort((a, b) => a.day - b.day);
    
    // Current animals in store (checked-in)
    const currentAnimals = await Booking.aggregate([
      {
        $match: {
          status: 'checked-in'
        }
      },
      {
        $lookup: {
          from: 'pets',
          localField: 'pet',
          foreignField: '_id',
          as: 'petInfo'
        }
      },
      {
        $unwind: '$petInfo'
      },
      {
        $group: {
          _id: '$petInfo.type',
          count: { $sum: 1 }
        }
      }
    ]);
    
    const totalInStore = currentAnimals.reduce((sum, item) => sum + item.count, 0);
    const dogs = currentAnimals.find(item => item._id === 'dog')?.count || 0;
    const cats = currentAnimals.find(item => item._id === 'cat')?.count || 0;
    
    const totalMonthlyRevenue = (monthlyRevenue[0]?.total || 0) + (monthlyAdditionalCharges[0]?.total || 0);
    
    res.json({
      success: true,
      data: {
        bookings: {
          total: totalBookings,
          latest: latestBookings
        },
        revenue: {
          thisMonth: totalMonthlyRevenue,
          transactions: monthlyRevenue[0]?.count || 0,
          dailyBreakdown: dailyRevenue,
          breakdown: {
            basePayments: monthlyRevenue[0]?.total || 0,
            additionalCharges: monthlyAdditionalCharges[0]?.total || 0,
            additionalChargesCount: monthlyAdditionalCharges[0]?.count || 0
          }
        },
        animals: {
          total: totalInStore,
          dogs,
          cats
        }
      }
    });
  } catch (error) {
    console.error('Error fetching admin dashboard:', error);
    res.status(500).json({ success: false, message: "Failed to fetch admin dashboard" });
  }
});

// Staff Dashboard Statistics
// 8
router.get("/reports/staff-dashboard", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    // Today's bookings breakdown
    const todayBookings = await Booking.find({
      checkInDate: { $gte: today, $lt: tomorrow }
    }).populate('customer', 'username displayName').populate('pet', 'name type');
    
    const waitingForCheckIn = todayBookings.filter(b => b.status === 'confirmed').length;
    const inProcessing = todayBookings.filter(b => b.status === 'checked-in').length;
    const checkedOut = await Booking.countDocuments({
      actualCheckOutTime: { $gte: today, $lt: tomorrow },
      status: 'checked-out'
    });
    
    // Today's payments
    const todayPayments = await Payment.aggregate([
      {
        $match: {
          paidAt: { $gte: today, $lt: tomorrow },
          status: { $in: ['completed', 'refunded'] },
          type: { $ne: 'additional_charges' }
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
    
    // Today's additional charges (paid)
    const todayAdditionalCharges = await Booking.aggregate([
      {
        $match: {
          'additionalCharges.paidAt': { $gte: today, $lt: tomorrow },
          'additionalCharges.status': 'paid'
        }
      },
      {
        $unwind: '$additionalCharges'
      },
      {
        $match: {
          'additionalCharges.paidAt': { $gte: today, $lt: tomorrow },
          'additionalCharges.status': 'paid'
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$additionalCharges.amount' },
          count: { $sum: 1 }
        }
      }
    ]);
    
    // Pending payments - count bookings with unpaid status or unpaid additional charges (distinct bookings)
    const pendingPaymentBookings = await Booking.aggregate([
      {
        $match: {
          status: { $ne: 'cancelled' },
          $or: [
            { paymentStatus: 'pending' },
            { 'additionalCharges.status': 'pending' }
          ]
        }
      },
      {
        $count: 'total'
      }
    ]);
    const pendingPayments = pendingPaymentBookings.length > 0 ? pendingPaymentBookings[0].total : 0;
    
    // Current animals in care (checked-in)
    const currentAnimals = await Booking.aggregate([
      {
        $match: {
          status: 'checked-in'
        }
      },
      {
        $lookup: {
          from: 'pets',
          localField: 'pet',
          foreignField: '_id',
          as: 'petInfo'
        }
      },
      {
        $unwind: '$petInfo'
      },
      {
        $group: {
          _id: '$petInfo.type',
          count: { $sum: 1 }
        }
      }
    ]);
    
    const totalInCare = currentAnimals.reduce((sum, item) => sum + item.count, 0);
    const dogs = currentAnimals.find(item => item._id === 'dog')?.count || 0;
    const cats = currentAnimals.find(item => item._id === 'cat')?.count || 0;
    
    const totalDailyRevenue = (todayPayments[0]?.total || 0) + (todayAdditionalCharges[0]?.total || 0);
    
    res.json({
      success: true,
      data: {
        todayBookings: {
          waitingForCheckIn,
          inProcessing,
          checkedOut,
          list: todayBookings
        },
        payments: {
          today: totalDailyRevenue,
          todayCount: todayPayments[0]?.count || 0,
          pending: pendingPayments,
          breakdown: {
            basePayments: todayPayments[0]?.total || 0,
            additionalCharges: todayAdditionalCharges[0]?.total || 0,
            additionalChargesCount: todayAdditionalCharges[0]?.count || 0
          }
        },
        animals: {
          total: totalInCare,
          dogs,
          cats
        }
      }
    });
  } catch (error) {
    console.error('Error fetching staff dashboard:', error);
    res.status(500).json({ success: false, message: "Failed to fetch staff dashboard" });
  }
});

// รายงานรายได้ (Admin only)
// 9
router.get("/reports/revenue", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { startDate, endDate, groupBy = 'channel' } = req.query;
    
    const start = startDate ? new Date(startDate) : new Date(new Date().setDate(1));
    const end = endDate ? new Date(endDate) : new Date();
    
    const totalRevenue = await Payment.calculateTotalRevenue(start, end);
    const byChannel = await Payment.getRevenueByChannel(start, end);
    
    res.json({
      success: true,
      data: {
        period: { start, end },
        total: totalRevenue,
        breakdown: byChannel
      }
    });
  } catch (error) {
    console.error('Error fetching revenue report:', error);
    res.status(500).json({ success: false, message: "Failed to fetch revenue report" });
  }
});

// รายงานสัตว์เลี้ยง (Admin only)
// 10 
router.get("/reports/pets", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const petStats = await Pet.aggregate([
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          avgWeight: { $avg: '$weight' }
        }
      }
    ]);
    
    const currentlyBoarded = await Pet.findCurrentlyBoarded();
    
    res.json({
      success: true,
      data: {
        stats: petStats,
        currentlyBoarded: currentlyBoarded.length
      }
    });
  } catch (error) {
    console.error('Error fetching pet report:', error);
    res.status(500).json({ success: false, message: "Failed to fetch pet report" });
  }
});

module.exports = router;
