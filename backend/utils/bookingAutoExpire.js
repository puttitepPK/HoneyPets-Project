const Booking = require('../models/Booking');
const PetZone = require('../models/PetZone');
const Notification = require('../models/Notification');
const { decrementZoneOccupancy } = require('./zoneManagement');
const { emitPetUpdate } = require('../socketConfig');

const PET_STATUS_OPTIONS = ['กิน', 'เล่น', 'นอน', 'อาบน้ำ', 'เดิน'];
const PET_STATUS_SCHEDULE = [
  { start: 420, end: 435, status: 'กิน' },
  { start: 436, end: 540, status: 'เล่น' },
  { start: 541, end: 690, status: 'นอน' },
  { start: 691, end: 720, status: 'กิน' },
  { start: 721, end: 840, status: 'นอน' },
  { start: 841, end: 960, status: 'เดิน' },
  { start: 961, end: 1050, status: 'เล่น' },
  { start: 1051, end: 1080, status: 'กิน' },
  { start: 1081, end: 1140, status: 'เดิน' },
  { start: 1141, end: 1200, status: 'อาบน้ำ' },
  { start: 1201, end: 419, status: 'นอน' }
];

const getScheduledPetStatus = (referenceDate = new Date()) => {
  const minutes = referenceDate.getHours() * 60 + referenceDate.getMinutes();
  const slot = PET_STATUS_SCHEDULE.find((item) => {
    if (item.end >= item.start) {
      return minutes >= item.start && minutes <= item.end;
    }
    return minutes >= item.start || minutes <= item.end;
  });
  return slot?.status || 'นอน';
};

const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60000);

/**
 * Auto-cancel bookings that have exceeded their check-out time
 * Called periodically (e.g., every hour via cron job)
 */
async function autoCancelOverdueBookings() {
  try {
    console.log('🔄 Starting auto-cancellation check for overdue bookings...');

    const now = new Date();

    // Find checked-in bookings that have exceeded their check-out time
    const overdueBookings = await Booking.find({
      status: 'checked-in',
      checkOutDate: { $lt: now }
    })
      .populate('customer', 'displayName email')
      .populate('pet', 'name');

    console.log(`Found ${overdueBookings.length} overdue bookings`);

    for (const booking of overdueBookings) {
      try {
        // Update booking status to cancelled
        booking.status = 'cancelled';
        booking.cancellationReason = 'Automatically cancelled due to exceeding reserved time';
        booking.cancelledAt = now;
        booking.cancelledBy = null; // System cancellation

        await booking.save();

        // Release zone occupancy
        if (booking.zone) {
          try {
            await decrementZoneOccupancy(booking.zone);
          } catch (error) {
            console.error(`Error updating zone occupancy for booking ${booking._id}:`, error);
          }
        }

        // Send notification to customer
        await Notification.create({
          user: booking.customer._id,
          type: 'booking_cancelled_overdue',
          title: '❌ Booking Cancelled',
          message: `Your booking for ${booking.pet.name} has been cancelled because it exceeded the reserved check-out time.`,
          relatedData: {
            booking: booking._id,
            pet: booking.pet._id
          }
        });

        console.log(`✅ Cancelled overdue booking: ${booking._id} - Pet: ${booking.pet.name}`);
      } catch (error) {
        console.error(`Error processing overdue booking ${booking._id}:`, error);
      }
    }

    console.log(`✅ Auto-cancellation check completed. Processed ${overdueBookings.length} bookings`);
    return { success: true, cancelledCount: overdueBookings.length };
  } catch (error) {
    console.error('❌ Error in autoCancelOverdueBookings:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Auto-expire pending bookings that exceed the expiration time
 * Called periodically (e.g., every hour via cron job)
 */
async function autoExpireBookings() {
  try {
    console.log('🔄 Starting auto-expiration check for bookings...');
    
    // Find all expired bookings
    const expiredBookings = await Booking.findExpiredBookings()
      .populate('customer', 'displayName email')
      .populate('pet', 'name');
    
    console.log(`Found ${expiredBookings.length} expired bookings`);
    
    for (const booking of expiredBookings) {
      try {
        // Update booking status to expired
        booking.status = 'expired';
        
        // Refund deposit if held
        if (booking.depositStatus === 'held') {
          await booking.refundDeposit();
        }
        
        await booking.save();
        
        // Note: Only "checked-in" bookings increment zone occupancy.
        // Pending/confirmed bookings that expire don't need occupancy decrements
        // since they were never checked-in and thus never incremented occupancy.
        
        // Send notification to customer
        await Notification.create({
          user: booking.customer._id,
          type: 'booking_expired',
          title: '⏰ Booking Expired',
          message: `Your booking for ${booking.pet.name} has expired and deposit has been refunded.`,
          relatedData: {
            booking: booking._id,
            pet: booking.pet._id
          }
        });
        
        console.log(`✅ Expired booking: ${booking._id} - Deposit refunded: ${booking.depositAmount} THB`);
      } catch (error) {
        console.error(`Error processing expired booking ${booking._id}:`, error);
      }
    }
    
    console.log(`✅ Auto-expiration check completed. Processed ${expiredBookings.length} bookings`);
    return { success: true, expiredCount: expiredBookings.length };
  } catch (error) {
    console.error('❌ Error in autoExpireBookings:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Calculate and apply overtime fees for late checkouts
 * Called when checking out a booking
 */
function calculateOvertimeFee(checkOutDate, actualCheckOutTime, overtimeRatePerHour = 50) {
  const scheduledCheckOut = new Date(checkOutDate);
  const actualCheckOut = new Date(actualCheckOutTime);
  
  // If actual checkout is before scheduled, no overtime
  if (actualCheckOut <= scheduledCheckOut) {
    return 0;
  }
  
  // Calculate hours late
  const millisecondsLate = actualCheckOut - scheduledCheckOut;
  const hoursLate = millisecondsLate / (1000 * 60 * 60);
  
  // Round up to nearest hour
  const roundedHours = Math.ceil(hoursLate);
  
  return roundedHours * overtimeRatePerHour;
}

/**
 * Calculate deposit amount based on total price
 * Typical: 10% of total price
 */
function calculateDepositAmount(totalPrice, depositPercentage = 0.1) {
  return Math.round(totalPrice * depositPercentage);
}

/**
 * Refund deposit to customer
 * In real scenario, this would trigger payment gateway refund
 */
async function refundDeposit(booking) {
  try {
    if (booking.depositStatus !== 'held' && booking.depositStatus !== 'used') {
      throw new Error('Deposit cannot be refunded - status: ' + booking.depositStatus);
    }
    
    // Process refund (in real scenario, call payment gateway)
    // For now, just update status
    await booking.refundDeposit();
    
    // Notify customer
    await Notification.create({
      user: booking.customer,
      type: 'deposit_refunded',
      title: '💰 Deposit Refunded',
      message: `Deposit of ${booking.depositAmount} THB has been refunded.`,
      relatedData: {
        booking: booking._id,
        depositAmount: booking.depositAmount
      }
    });
    
    return { success: true, refundedAmount: booking.depositAmount };
  } catch (error) {
    console.error('Error refunding deposit:', error);
    throw error;
  }
}

/**
 * Apply deposit to final payment
 * Reduces final amount customer needs to pay
 */
async function applyDepositToPayment(booking, finalAmount) {
  try {
    if (booking.depositStatus !== 'held') {
      throw new Error('Deposit is not held - cannot apply');
    }
    
    // Apply deposit
    await booking.useDeposit();
    
    // Calculate final payment after deposit
    const paymentAfterDeposit = Math.max(0, finalAmount - booking.depositAmount);
    
    return {
      success: true,
      originalAmount: finalAmount,
      depositApplied: booking.depositAmount,
      finalPaymentDue: paymentAfterDeposit
    };
  } catch (error) {
    console.error('Error applying deposit:', error);
    throw error;
  }
}

async function autoUpdatePetStatuses() {
  try {
    const now = new Date();
    const bookings = await Booking.find({ status: 'checked-in' })
      .populate('pet', 'name type petImage owner')
      .populate('customer', 'displayName username phone email')
      .populate('zone', 'zoneName');

    const total = bookings.length;
    let updatedCount = 0;

    for (const booking of bookings) {
      booking.petStatus = booking.petStatus || {};
      const petStatus = booking.petStatus;
      let manualOverrideUntil = petStatus.manualOverrideUntil ? new Date(petStatus.manualOverrideUntil) : null;

      if (petStatus.manualOverride && !manualOverrideUntil) {
        petStatus.manualOverride = false;
      }

      const manualOverrideActive = petStatus.manualOverride && manualOverrideUntil && manualOverrideUntil > now;
      if (manualOverrideActive) {
        continue;
      }

      let manualOverrideCleared = false;
      if (petStatus.manualOverride && manualOverrideUntil && manualOverrideUntil <= now) {
        petStatus.manualOverride = false;
        petStatus.manualOverrideUntil = null;
        manualOverrideCleared = true;
      }

      const scheduledStatus = getScheduledPetStatus(now);
      const statusChanged = petStatus.currentStatus !== scheduledStatus || petStatus.updatedBy !== 'system';

      if (!statusChanged && !manualOverrideCleared) {
        continue;
      }

      petStatus.currentStatus = scheduledStatus;
      petStatus.lastUpdated = now;
      petStatus.updatedBy = 'system';
      petStatus.updatedByUser = null;
      petStatus.history = petStatus.history || [];
      petStatus.history.push({
        status: scheduledStatus,
        timestamp: now,
        updatedBy: 'system',
        updatedByUser: null
      });

      await booking.save();

      emitPetUpdate('pet-status-updated', {
        bookingId: booking._id,
        pet: booking.pet,
        customer: booking.customer,
        zone: booking.zone,
        petStatus: booking.petStatus,
        status: booking.status,
      }, booking.customer?._id);

      updatedCount += 1;
    }

    return { success: true, updatedCount, total };
  } catch (error) {
    console.error('Error auto updating pet statuses:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Validate if booking can be approved based on pet approval status
 */
async function validateBookingApproval(bookingId) {
  try {
    const booking = await Booking.findById(bookingId)
      .populate('pet');
    
    if (!booking) {
      throw new Error('Booking not found');
    }
    
    if (!booking.pet.isEligibleForBooking()) {
      throw new Error(`Pet is not eligible for booking. Status: ${booking.pet.status}`);
    }
    
    // Check if zone still has capacity (if applicable)
    if (booking.zone) {
      const zone = await PetZone.findById(booking.zone);
      if (!zone || !zone.hasAvailableSlots()) {
        throw new Error('Zone no longer has available capacity');
      }
    }
    
    return { valid: true };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

module.exports = {
  autoExpireBookings,
  autoCancelOverdueBookings,
  calculateOvertimeFee,
  calculateDepositAmount,
  refundDeposit,
  applyDepositToPayment,
  validateBookingApproval,
  autoUpdatePetStatuses,
  getScheduledPetStatus,
  addMinutes,
  PET_STATUS_OPTIONS
};