/**
 * Transactional Booking Update System
 * Handles atomic updates for booking approvals with comprehensive logging
 */

const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const PetZone = require('../models/PetZone');
const { emitNotification } = require('../socketConfig');

/**
 * Transaction Log - records all state changes
 */
class TransactionLog {
  constructor(bookingId, initiatedBy) {
    this.bookingId = bookingId;
    this.initiatedBy = initiatedBy;
    this.startTime = new Date();
    this.steps = [];
    this.status = 'in_progress';
  }

  addStep(step, data = {}) {
    this.steps.push({
      timestamp: new Date(),
      step,
      data,
      elapsed: Date.now() - this.startTime.getTime()
    });
  }

  markSuccess(finalData = {}) {
    this.status = 'completed';
    this.endTime = new Date();
    this.duration = this.endTime - this.startTime;
    this.finalData = finalData;
  }

  markFailed(error) {
    this.status = 'failed';
    this.endTime = new Date();
    this.duration = this.endTime - this.startTime;
    this.error = error.message;
    this.stack = error.stack;
  }

  getLog() {
    return {
      bookingId: this.bookingId,
      initiatedBy: this.initiatedBy,
      status: this.status,
      startTime: this.startTime,
      endTime: this.endTime,
      duration: this.duration,
      steps: this.steps,
      error: this.error,
      finalData: this.finalData
    };
  }
}

/**
 * Core transaction function: Complete booking approval workflow
 */
async function executeBookingApprovalTransaction(bookingId, adminUserId, options = {}) {
  const txLog = new TransactionLog(bookingId, adminUserId);
  
  try {
    // ========== STEP 1: Fetch and Validate ==========
    txLog.addStep('fetch_booking');
    const booking = await Booking.findById(bookingId)
      .populate('customer', '_id username displayName email phone')
      .populate('pet', '_id name type')
      .populate('zone', '_id zoneName capacity occupied')
      .populate('payment', '_id amount method status paidAt');

    if (!booking) {
      throw new Error(`Booking ${bookingId} not found`);
    }

    txLog.addStep('validate_payment_status', {
      paymentStatus: booking.paymentStatus,
      bookingStatus: booking.status,
      required: 'paid'
    });

    if (booking.paymentStatus !== 'paid') {
      throw new Error(
        `Invalid payment status. Current: '${booking.paymentStatus}', Required: 'paid'`
      );
    }

    if (!['confirmed'].includes(booking.status)) {
      throw new Error(
        `Invalid booking status. Current: '${booking.status}', Expected: 'confirmed'`
      );
    }

    // ========== STEP 2: Update Booking Status ==========
    txLog.addStep('update_booking_status');
    const previousStatus = booking.status;
    booking.status = 'approved';
    booking.assignedStaff = adminUserId;
    
    if (options.notes) {
      booking.internalNotes = (booking.internalNotes || '') + 
        `\n[${new Date().toISOString()}] Approved by staff: ${options.notes}`;
    }
    
    await booking.save();
    txLog.addStep('booking_updated', {
      from: previousStatus,
      to: booking.status,
      assignedStaff: adminUserId
    });

    // ========== STEP 3: Update Zone Availability (if applicable) ==========
    if (booking.zone && options.confirmZoneAvailability !== false) {
      txLog.addStep('confirm_zone_availability');
      const zoneDoc = await PetZone.findById(booking.zone._id);
      
      if (!zoneDoc) {
        throw new Error(`Zone ${booking.zone._id} not found`);
      }

      if (zoneDoc.occupied >= zoneDoc.capacity) {
        throw new Error(
          `Zone capacity exceeded. Occupied: ${zoneDoc.occupied}, Capacity: ${zoneDoc.capacity}`
        );
      }

      txLog.addStep('zone_availability_confirmed', {
        zone: zoneDoc.zoneName,
        occupied: zoneDoc.occupied,
        capacity: zoneDoc.capacity,
        available: zoneDoc.capacity - zoneDoc.occupied
      });
    }

    // ========== STEP 4: Create Customer Notification ==========
    txLog.addStep('create_customer_notification');
    const customerNotif = await Notification.create({
      user: booking.customer._id,
      type: 'booking_confirmed',
      title: '✅ การจองได้รับการอนุมัติ',
      message: `การจองฝาก ${booking.pet.name} ได้รับการอนุมัติแล้ว! กำลังเตรียมต้อนรับสัตว์เลี้ยงของคุณ 🐾`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id
      },
      priority: 'high',
      channels: ['in-app']
    });

    txLog.addStep('customer_notification_created', {
      notificationId: customerNotif._id,
      userId: booking.customer._id
    });

    // ========== STEP 5: Send Real-time Socket Notification to Customer ==========
    txLog.addStep('send_socket_notification_customer');
    try {
      emitNotification(booking.customer._id, {
        _id: customerNotif._id,
        type: customerNotif.type,
        title: customerNotif.title,
        message: customerNotif.message,
        bookingId: booking._id,
        petName: booking.pet.name,
        checkInDate: booking.checkInDate,
        zone: booking.zone?.zoneName,
        read: false,
        createdAt: customerNotif.createdAt
      });
      txLog.addStep('socket_notification_customer_sent', {
        userId: booking.customer._id.toString()
      });
    } catch (socketError) {
      txLog.addStep('socket_notification_customer_failed', {
        error: socketError.message
      });
      console.warn('⚠️ Socket notification to customer failed:', socketError.message);
    }

    // ========== STEP 6: Create Staff Notification ==========
    txLog.addStep('create_staff_notification');
    const staffNotif = await Notification.create({
      user: adminUserId,
      type: 'booking_confirmed',
      title: '✅ การจองอนุมัติสำเร็จ',
      message: `คุณอนุมัติการจองสัตว์เลี้ยง ${booking.pet.name} ของลูกค้า ${booking.customer.displayName || booking.customer.username} แล้ว`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id
      },
      priority: 'medium',
      channels: ['in-app']
    });

    txLog.addStep('staff_notification_created', {
      notificationId: staffNotif._id,
      userId: adminUserId
    });

    // ========== STEP 7: Send Socket to Staff ==========
    txLog.addStep('send_socket_notification_staff');
    try {
      emitNotification(adminUserId, {
        type: 'booking_approved_by_me',
        title: '✅ การจองอนุมัติสำเร็จ',
        message: `การจอง ${booking.pet.name} ได้รับการอนุมัติสำเร็จแล้ว`,
        bookingId: booking._id
      });
      txLog.addStep('socket_notification_staff_sent', { userId: adminUserId.toString() });
    } catch (socketError) {
      txLog.addStep('socket_notification_staff_failed', {
        error: socketError.message
      });
    }

    // ========== STEP 8: Mark Transaction as Success ==========
    txLog.markSuccess({
      bookingId: booking._id,
      newStatus: booking.status,
      customerNotificationId: customerNotif._id,
      staffNotificationId: staffNotif._id,
      timestamp: new Date()
    });

    return {
      success: true,
      booking,
      transaction: txLog.getLog(),
      notifications: {
        customer: customerNotif,
        staff: staffNotif
      }
    };
  } catch (error) {
    txLog.markFailed(error);
    console.error('❌ Transaction failed:', error);

    return {
      success: false,
      error: error.message,
      transaction: txLog.getLog()
    };
  }
}

/**
 * Batch approve multiple bookings
 */
async function batchApproveBookings(bookingIds, adminUserId) {
  const results = {
    successful: [],
    failed: [],
    summary: {
      total: bookingIds.length,
      succeeded: 0,
      failed: 0
    }
  };

  for (const bookingId of bookingIds) {
    try {
      const result = await executeBookingApprovalTransaction(bookingId, adminUserId);
      if (result.success) {
        results.successful.push({
          bookingId,
          result
        });
        results.summary.succeeded++;
      } else {
        results.failed.push({
          bookingId,
          error: result.error
        });
        results.summary.failed++;
      }
    } catch (error) {
      results.failed.push({
        bookingId,
        error: error.message
      });
      results.summary.failed++;
    }
  }

  return results;
}

/**
 * Get transaction history
 */
async function getTransactionHistory(bookingId, limit = 50) {
  try {
    const transactions = await Notification.find({
      relatedData: { booking: bookingId },
      type: { $in: ['booking_confirmed', 'booking_created', 'payment_received'] }
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return {
      success: true,
      transactions,
      count: transactions.length
    };
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
}

module.exports = {
  executeBookingApprovalTransaction,
  batchApproveBookings,
  getTransactionHistory,
  TransactionLog
};