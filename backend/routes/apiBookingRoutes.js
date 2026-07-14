const express = require("express");
const mongoose = require('mongoose');
const router = express.Router();
const { authenticateToken, authorizeRole } = require("../middleware/authMiddleware");
const Booking = require('../models/Booking');
const Pet = require('../models/Pet');
const User = require('../models/User');
const Service = require('../models/Service');
const VaccineType = require('../models/VaccineType');
const Payment = require('../models/Payment');
const Notification = require('../models/Notification');
const PetZone = require('../models/PetZone');
const { calculateTimeViolation } = require('../utils/timeComparison');
const { fixPetZones } = require('../utils/fixPetZones');
const { findAvailableZone, incrementZoneOccupancy, decrementZoneOccupancy } = require('../utils/zoneManagement');
const { emitNotification, emitPetUpdate } = require('../socketConfig');
const { createBoardingHistory } = require('../services/boardingHistoryService');
const { calculateRefundPolicy, calculateRefundAmount, getRefundReason } = require('../utils/refundCalculator');
const { getScheduledPetStatus, addMinutes, PET_STATUS_OPTIONS, autoUpdatePetStatuses } = require('../utils/bookingAutoExpire');

const DOG_LARGE_THRESHOLD = 15;

function resolveZoneNameByWeight(petType, weight) {
  if (!petType || weight === undefined || weight === null) {
    return null;
  }
  const numericWeight = typeof weight === 'number' ? weight : parseFloat(weight);
  if (Number.isNaN(numericWeight)) {
    return null;
  }
  if (petType === 'cat') {
    return 'Cat Zone';
  }
  if (petType === 'dog') {
    return numericWeight >= DOG_LARGE_THRESHOLD ? 'Large Dog Zone' : 'Small Dog Zone';
  }
  return null;
}

const ZONE_PRICING = {
  'Cat Zone': { daily: 300, weekly: 1800, monthly: 6500 },
  'Small Dog Zone': { daily: 350, weekly: 2100, monthly: 7500 },
  'Large Dog Zone': { daily: 450, weekly: 2700, monthly: 9500 }
};

const SERVICE_PRICING = {
  Bath: 150,
  Grooming: 300,
  Vaccination: 200
};


// 1
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { status, startDate, endDate } = req.query;
    const filter = {};
    
    // ถ้าเป็น user ธรรมดา ดูเฉพาะจองของตัวเอง
    if (req.user.role === 'user') {
      filter.customer = req.user.userId;
    }
    
    // Support multiple statuses (comma-separated)
    if (status) {
      if (status.includes(',')) {
        filter.status = { $in: status.split(',').map(s => s.trim()) };
      } else {
        filter.status = status;
      }
    }
    
    if (startDate || endDate) {
      filter.checkInDate = {};
      if (startDate) filter.checkInDate.$gte = new Date(startDate);
      if (endDate) filter.checkInDate.$lte = new Date(endDate);
    }
    
    const bookings = await Booking.find(filter)
      .populate('customer', 'username displayName email phone')
      .populate('pet', 'name type species weight petImage')
      .populate('zone', 'zoneName dailyRate capacity occupied')
      .populate('boardingService', 'name category')
      .populate('additionalServices.service', 'name price')
      .populate('additionalVaccines.vaccineType', 'name price species')
      .populate('appliedPromotion.promotionId')
      .sort({ createdAt: -1 });
    
    res.json({
      success: true,
      message: "Bookings retrieved successfully",
      data: { 
        bookings,
        total: bookings.length 
      }
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch bookings" 
    });
  }
});


// 2
router.get("/my-bookings", authenticateToken, async (req, res) => {
  try {
    console.log("🔍 [/my-bookings] Request received");
    console.log("👤 User ID:", req.user.userId);
    console.log("👥 User Role:", req.user.role);

    const filter = {
      customer: req.user.userId,
      status: { $in: ['confirmed', 'checked-in'] }
    };
    
    console.log("🔎 Query filter:", JSON.stringify(filter));

    const bookings = await Booking.find(filter)
      .populate({
        path: 'pet',
        select: 'name type species weight petImage _id'
      })
      .populate({
        path: 'zone',
        select: 'zoneName dailyRate _id capacity occupied'
      })
      .populate({
        path: 'payment',
        select: 'amount status refund'
      })
      .populate({
        path: 'additionalServices.service',
        select: 'name _id'
      })
      .select('_id pet zone checkInDate checkInTime checkOutDate checkOutTime scheduledCheckIn scheduledCheckOut status totalPrice finalPrice originalPrice appliedPromotion services additionalServices timeViolation actualCheckInTime actualCheckOutTime additionalVaccines paymentStatus petStatus payment additionalCharges additionalChargesSummary outstandingBalance')
      .sort({ checkInDate: 1 });
    
    console.log("✅ Found bookings:", bookings.length);
    if (bookings.length > 0) {
      console.log("📦 First booking:", JSON.stringify(bookings[0], null, 2));
    }
    
    res.json({
      success: true,
      message: "My bookings retrieved successfully",
      data: { 
        bookings,
        total: bookings.length 
      }
    });
  } catch (error) {
    console.error('❌ Error fetching my bookings:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch bookings",
      error: error.message
    });
  }
});


// 3 
router.get("/all-bookings", authenticateToken, async (req, res) => {
  try {
    console.log("🔍 [/all-bookings] Request received");
    console.log("👤 User ID:", req.user.userId);

    const filter = {
      customer: req.user.userId
    };
    
    console.log("🔎 Query filter:", JSON.stringify(filter));

    const bookings = await Booking.find(filter)
      .populate({
        path: 'pet',
        select: 'name type species weight petImage _id'
      })
      .populate({
        path: 'zone',
        select: 'zoneName dailyRate _id capacity occupied'
      })
      .populate({
        path: 'payment',
        select: 'amount status refund'
      })
      .populate({
        path: 'additionalServices.service',
        select: 'name _id'
      })
      .select('_id pet zone checkInDate checkInTime checkOutDate checkOutTime scheduledCheckIn scheduledCheckOut status totalPrice finalPrice originalPrice appliedPromotion services additionalServices timeViolation actualCheckInTime actualCheckOutTime additionalVaccines paymentStatus petStatus payment additionalCharges additionalChargesSummary outstandingBalance')
      .sort({ checkInDate: 1 });
    
    console.log("✅ Found bookings:", bookings.length);
    
    res.json({
      success: true,
      message: "All bookings retrieved successfully",
      data: { 
        bookings,
        total: bookings.length 
      }
    });
  } catch (error) {
    console.error('❌ Error fetching all bookings:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch bookings",
      error: error.message
    });
  }
});


// 4
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'username displayName email phone avatar')
      .populate('pet', 'name type species weight petImage vaccine')
      .populate('zone', 'zoneName dailyRate capacity occupied')
      .populate('boardingService', 'name category description')
      .populate('additionalServices.service', 'name price category')
      .populate('additionalVaccines.vaccineType', 'name price species')
      .populate('assignedStaff', 'displayName email')
      .populate('payment')
      .populate('additionalCharges.createdBy', 'displayName username role')
      .populate('additionalCharges.reviewedBy', 'displayName username role')
      .populate('additionalCharges.paidBy', 'displayName username role');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (req.user.role === 'user' && booking.customer._id.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }
    
    res.json({
      success: true,
      data: { booking }
    });
  } catch (error) {
    console.error('Error fetching booking:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to fetch booking" 
    });
  }
});

// 5
router.get("/:id/pet-status", authenticateToken, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .select('status pet customer petStatus checkInDate checkInTime')
      .populate('pet', 'name type species petImage owner')
      .populate('customer', 'displayName username phone email');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (req.user.role === 'user' && booking.customer._id.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }

    res.json({
      success: true,
      data: {
        bookingId: booking._id,
        bookingStatus: booking.status,
        petStatus: booking.petStatus || null,
        checkInDate: booking.checkInDate,
        checkInTime: booking.checkInTime,
      }
    });
  } catch (error) {
    console.error('Error fetching pet status:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pet status"
    });
  }
});

// 6
router.post("/", authenticateToken, async (req, res) => {
  try {
    const {
      petId,
      checkInDate,
      checkInTime,
      checkOutDate,
      checkOutTime,
      boardingServiceId,
      additionalServices,
      specialRequests,
      channel = 'online',
      services,
      depositAmount,
      calendarDays,
      additionalVaccines
    } = req.body;
    
    // Validation
    if (!petId || !checkInDate || !checkOutDate || !checkInTime || !checkOutTime) {
      return res.status(400).json({
        success: false,
        message: "กรุณากรอกข้อมูลให้ครบถ้วน"
      });
    }

    if (additionalVaccines && !Array.isArray(additionalVaccines)) {
      return res.status(400).json({
        success: false,
        message: "Invalid additional vaccines format"
      });
    }
    
    const timePattern = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
    if (!timePattern.test(checkInTime) || !timePattern.test(checkOutTime)) {
      return res.status(400).json({
        success: false,
        message: "Invalid time format. Use HH:mm"
      });
    }
    
    const scheduledCheckIn = new Date(`${checkInDate}T${checkInTime}:00`);
    const scheduledCheckOut = new Date(`${checkOutDate}T${checkOutTime}:00`);
    
    if (Number.isNaN(scheduledCheckIn.getTime()) || Number.isNaN(scheduledCheckOut.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid date or time provided"
      });
    }
    
    // Parse dates as UTC midnight to avoid timezone issues
    const checkInDateOnly = new Date(checkInDate + 'T00:00:00.000Z');
    const checkOutDateOnly = new Date(checkOutDate + 'T00:00:00.000Z');
    
    if (checkOutDateOnly < checkInDateOnly) {
      return res.status(400).json({
        success: false,
        message: "Check-out date must not be before Check-in date"
      });
    }
    
    const toMinutes = (time) => {
      const [hours, minutes] = time.split(':').map(Number);
      return hours * 60 + minutes;
    };

    const checkInMinutes = toMinutes(checkInTime);
    const checkOutMinutes = toMinutes(checkOutTime);
    const startMinutes = 9 * 60;
    const endMinutes = 21 * 60;

    if (checkInMinutes < startMinutes || checkInMinutes > endMinutes || checkOutMinutes < startMinutes || checkOutMinutes > endMinutes) {
      return res.status(400).json({
        success: false,
        message: "Service hours: 09:00 - 21:00"
      });
    }

    // ตรวจสอบว่าสัตว์เลี้ยงเป็นของผู้ใช้หรือไม่
    const pet = await Pet.findById(petId).populate('vaccines.vaccineType');
    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found"
      });
    }
    
    if (req.user.role === 'user' && pet.owner.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Not your pet"
      });
    }
    
    // 🆕 Check if pet is eligible for booking
    if (!pet.isEligibleForBooking()) {
      return res.status(400).json({
        success: false,
        message: "Pet is not approved for booking. Status: " + pet.status
      });
    }
    
    // ✅ Check if this specific pet already has an active booking
    const existingPetBooking = await Booking.exists({
      pet: petId,
      status: { $in: ['pending', 'confirmed', 'checked-in'] }
    });

    if (existingPetBooking) {
      return res.status(409).json({
        success: false,
        message: "สัตว์เลี้ยงตัวนี้มีการจองที่ใช้งานอยู่แล้ว โปรดรอให้การจองปัจจุบันเสร็จสิ้นก่อนสร้างการจองใหม่"
      });
    }
    
    // Get default boarding service if not provided
    let boardingService = null;
    if (boardingServiceId) {
      boardingService = await Service.findById(boardingServiceId);
      if (!boardingService || boardingService.category !== 'boarding') {
        return res.status(404).json({
          success: false,
          message: "Invalid boarding service"
        });
      }
    }
    
    // คำนวณจำนวนวัน (นับตามปฏิทินแบบรวมวันเข้าและวันออก)
    const checkIn = new Date(checkInDateOnly);
    const checkOut = new Date(checkOutDateOnly);
    const millisecondsPerDay = 1000 * 60 * 60 * 24;
    const duration = Math.floor((checkOut - checkIn) / millisecondsPerDay) + 1;
    
    if (calendarDays && Number.isInteger(calendarDays) && calendarDays > 0) {
      if (calendarDays !== duration) {
        console.warn(`Calendar days mismatch for booking request. Calculated: ${duration}, Provided: ${calendarDays}`);
      }
    }
    
    if (duration <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid date range"
      });
    }
    
    const zone = await findAvailableZone(pet.type, checkIn, checkOut, pet.weight);
    
    if (!zone) {
      return res.status(409).json({
        success: false,
        message: pet.type === 'dog' ? 'ไม่มีโซนว่างสำหรับสุนัข' : 'ไม่มีโซนว่างสำหรับแมว'
      });
    }
    
    const zonePricing = ZONE_PRICING[zone.zoneName] || {
      daily: zone.dailyRate || 300
    };
    const dailyRate = zonePricing.daily || zone.dailyRate || 300;
    const basePrice = duration * dailyRate;
    
    let additionalPrice = 0;
    const processedAdditionalServices = [];
    
    if (additionalServices && additionalServices.length > 0) {
      for (const serviceItem of additionalServices) {
        // Handle both formats: plain ID string or {serviceId, price, name} object
        const serviceId = serviceItem.serviceId || serviceItem;
        const providedPrice = serviceItem.price;
        const providedName = serviceItem.name;
        
        const service = await Service.findById(serviceId);
        if (service) {
          // Use provided price or fall back to service price
          const finalPrice = providedPrice !== undefined ? providedPrice : (service.price || 0);
          additionalPrice += finalPrice;
          processedAdditionalServices.push({
            service: serviceId,
            name: providedName || service.name || 'Service',
            price: finalPrice
          });
        }
      }
    }
    
    let finalServices = services ? [...services] : [];
    let serviceAdditionalPrice = 0;
    
    // If specific vaccines are selected, remove 'Vaccination' from services to avoid double-charging
    if (additionalVaccines && additionalVaccines.length > 0) {
      finalServices = finalServices.filter(service => service !== 'Vaccination');
    }
    
    if (finalServices.length > 0) {
      finalServices.forEach(service => {
        if (SERVICE_PRICING[service]) {
          serviceAdditionalPrice += SERVICE_PRICING[service];
        }
      });
    }
    
    let processedVaccines = [];
    let vaccineTotalPrice = 0;
    
    if (additionalVaccines && additionalVaccines.length > 0) {
      const vaccineIds = additionalVaccines
        .filter(item => item && item.vaccineType)
        .map(item => item.vaccineType);
      
      if (vaccineIds.length !== additionalVaccines.length) {
        return res.status(400).json({
          success: false,
          message: "Invalid vaccine selection"
        });
      }
      
      const vaccineDocs = await VaccineType.find({
        _id: { $in: vaccineIds },
        isActive: true
      });
      
      const vaccineMap = new Map(
        vaccineDocs.map(doc => [doc._id.toString(), doc])
      );
      
      for (const vaccine of additionalVaccines) {
        const vaccineId = vaccine.vaccineType.toString();
        const lookup = vaccineMap.get(vaccineId);
        
        if (!lookup) {
          return res.status(400).json({
            success: false,
            message: "Invalid vaccine selection"
          });
        }
        
        vaccineTotalPrice += lookup.price || 0;
        processedVaccines.push({
          vaccineType: lookup._id,
          name: lookup.name,
          price: lookup.price || 0
        });
      }
    }
    
    // Only add Vaccination service if pet requires it AND no specific vaccines were selected
    if (pet.requiresVaccinationAtCheckIn() && processedVaccines.length === 0 && !finalServices.includes('Vaccination')) {
      finalServices.push('Vaccination');
      serviceAdditionalPrice += SERVICE_PRICING['Vaccination'] || 0;
    } else if (processedVaccines.length > 0 && !finalServices.includes('Vaccination')) {
      // If specific vaccines were selected, add Vaccination flag to services but don't charge again
      finalServices.push('Vaccination');
    }
    
    additionalPrice += serviceAdditionalPrice;
    
    const totalPrice = basePrice + additionalPrice + vaccineTotalPrice;
    const finalDepositAmount = Math.round(totalPrice * 0.1);
    
    const booking = new Booking({
      customer: req.user.userId,
      pet: petId,
      zone: zone._id,
      checkInDate: checkIn,
      checkInTime,
      checkOutDate: checkOut,
      checkOutTime,
      scheduledCheckIn,
      scheduledCheckOut,
      requestedCheckInTime: scheduledCheckIn,
      requestedCheckOutTime: scheduledCheckOut,
      duration,
      boardingService: boardingServiceId || null,
      basePrice,
      additionalServices: processedAdditionalServices,
      additionalVaccines: processedVaccines,
      services: finalServices,
      totalPrice,
      specialRequests,
      channel,
      depositAmount: finalDepositAmount,
      depositStatus: 'held',
      status: 'pending'
    });
    
    await booking.setExpirationTime(24);
    await booking.save();
    
    // 🆕 Update vaccine status to "pending" if vaccines were selected
    if (processedVaccines.length > 0) {
      // Extract vaccine codes from names (e.g., "Rabies (VA)" -> "VA")
      const vaccineCodeMap = {
        'Rabies': 'VA',
        'DHPP': 'VB',
        'DHPPV': 'VB',
        'FeLV': 'VC',
        'Calicivirus': 'VD',
        'Panleukopenia': 'VE',
        'Feline Leukemia': 'VF',
        'Additional': 'VG'
      };
      
      // Initialize vaccineStatusInfo if not exists
      if (!pet.vaccineStatusInfo) {
        pet.vaccineStatusInfo = {
          VA: { status: 'not-administered' },
          VB: { status: 'not-administered' },
          VC: { status: 'not-administered' },
          VD: { status: 'not-administered' },
          VE: { status: 'not-administered' },
          VF: { status: 'not-administered' },
          VG: { status: 'not-administered' }
        };
      }
      
      // Update selected vaccines to "pending"
      processedVaccines.forEach(vaccine => {
        let vaccineCode = null;
        for (const [key, code] of Object.entries(vaccineCodeMap)) {
          if (vaccine.name.includes(key)) {
            vaccineCode = code;
            break;
          }
        }
        
        if (vaccineCode) {
          pet.vaccineStatusInfo[vaccineCode].status = 'pending';
          pet.vaccineStatusInfo[vaccineCode].pendingSince = new Date();
        }
      });
      
      await pet.save();
    }
    
    const notification = await Notification.create({
      user: req.user.userId,
      type: 'booking_created',
      title: '📅 รอการยืนยันการจอง',
      message: `การจองฝาก ${pet.name} ถูกสร้างแล้ว กำลังรอการอนุมัติจากเจ้าหน้าที่`,
      relatedData: {
        booking: booking._id,
        pet: petId
      }
    });
    
    emitNotification(req.user.userId, {
      _id: notification._id,
      type: notification.type,
      title: notification.title,
      message: notification.message,
      read: false,
      createdAt: notification.createdAt
    });

    // Create payment reminder notification
    const paymentDeadline = new Date();
    paymentDeadline.setHours(paymentDeadline.getHours() + 24);

    const paymentNotification = await Notification.create({
      user: req.user.userId,
      type: 'payment_pending',
      title: '⏰ กรุณาชำระเงินภายใน 24 ชั่วโมง',
      message: `การจองฝาก ${pet.name} ต้องชำระเงินภายในวันที่ ${paymentDeadline.toLocaleDateString('th-TH')} ${paymentDeadline.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' })}`,
      relatedData: {
        booking: booking._id,
        pet: petId
      },
      priority: 'high'
    });

    emitNotification(req.user.userId, {
      _id: paymentNotification._id,
      type: paymentNotification.type,
      title: paymentNotification.title,
      message: paymentNotification.message,
      read: false,
      createdAt: paymentNotification.createdAt
    });
    
    res.status(201).json({
      success: true,
      message: 'Booking created successfully. Waiting for approval.',
      data: {
        booking,
        deposit: {
          amount: finalDepositAmount,
          status: 'held'
        }
      }
    });
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to create booking",
      error: error.message 
    });
  }
});


// 7
router.put("/:id/status", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { status, rejectionReason, assignedStaff } = req.body;
    
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'username displayName email')
      .populate('pet', 'name type')
      .populate('additionalVaccines.vaccineType', 'name price species');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    const previousStatus = booking.status;
    const checkInStatus = 'checked-in';
    const releaseStatuses = new Set(['cancelled', 'rejected', 'expired', 'checked-out']);
    
    if (booking.zone) {
      // Only increment occupancy when status becomes 'checked-in' (pet actually arrives)
      if (previousStatus !== checkInStatus && status === checkInStatus) {
        try {
          await incrementZoneOccupancy(booking.zone);
          // Update pet's zone field when booking is checked-in
          const Pet = require('../models/Pet');
          const zoneDoc = await PetZone.findById(booking.zone);
          if (zoneDoc) {
            await Pet.updateOne(
              { _id: booking.pet._id },
              { $set: { zone: zoneDoc.zoneName } }
            );
          }
        } catch (zoneError) {
          return res.status(409).json({
            success: false,
            message: 'Zone is full, please choose another date'
          });
        }
      } 
      // Only decrement occupancy when status changes FROM 'checked-in' to release status
      else if (previousStatus === checkInStatus && releaseStatuses.has(status)) {
        await decrementZoneOccupancy(booking.zone);
        // Clear pet's zone field when booking is released
        const Pet = require('../models/Pet');
        await Pet.updateOne(
          { _id: booking.pet._id },
          { $set: { zone: null } }
        );
      }
    }
    
    booking.status = status;
    if (status === 'checked-in') {
      const now = new Date();
      const scheduledStatus = getScheduledPetStatus(now);
      booking.petStatus = booking.petStatus || {};
      booking.petStatus.currentStatus = scheduledStatus;
      booking.petStatus.lastUpdated = now;
      booking.petStatus.updatedBy = 'system';
      booking.petStatus.updatedByUser = null;
      booking.petStatus.manualOverride = false;
      booking.petStatus.manualOverrideUntil = null;
      booking.petStatus.history = booking.petStatus.history || [];
      booking.petStatus.history.push({
        status: scheduledStatus,
        timestamp: now,
        updatedBy: 'system',
        updatedByUser: null
      });
    } else if (booking.petStatus) {
      booking.petStatus.currentStatus = null;
      booking.petStatus.lastUpdated = new Date();
      booking.petStatus.updatedBy = 'system';
      booking.petStatus.updatedByUser = null;
      booking.petStatus.manualOverride = false;
      booking.petStatus.manualOverrideUntil = null;
    }
    
    if (status === 'rejected' && rejectionReason) {
      booking.rejectionReason = rejectionReason;
      booking.rejectedAt = new Date();
      booking.rejectedBy = req.user.userId;
      
      // สร้าง Notification
      const notification = await Notification.create({
        user: booking.customer._id,
        type: 'booking_rejected',
        title: '❌ การจองถูกปฏิเสธ',
        message: `การจองฝาก ${booking.pet.name} ถูกปฏิเสธ เหตุผล: ${rejectionReason}`,
        relatedData: {
          booking: booking._id,
          pet: booking.pet._id
        }
      });
      
      // ✨ Send real-time notification with booking data
      emitNotification(booking.customer._id, {
        _id: notification._id,
        type: 'booking_rejected',
        title: notification.title,
        message: notification.message,
        bookingId: booking._id,
        rejectionReason: rejectionReason,
        read: false,
        createdAt: notification.createdAt
      });
    }
    
    if (status === 'confirmed') {
      if (assignedStaff) {
        booking.assignedStaff = assignedStaff;
      }
      
      // 🆕 Update pet's zone when booking is confirmed (approved)
      if (booking.zone) {
        const Pet = require('../models/Pet');
        await Pet.updateOne(
          { _id: booking.pet._id },
          { $set: { zone: booking.zone } }
        );
      }
      
      // สร้าง Notification
      const notification = await Notification.create({
        user: booking.customer._id,
        type: 'booking_confirmed',
        title: '✅ การจองได้รับการยืนยัน',
        message: `การจองฝาก ${booking.pet.name} ได้รับการยืนยันแล้ว`,
        relatedData: {
          booking: booking._id,
          pet: booking.pet._id
        }
      });
      
      // ✨ Send real-time notification with full booking data
      const fullBooking = await Booking.findById(booking._id)
        .populate('pet', 'name type species weight petImage')
        .populate('zone', 'zoneName')
        .populate('customer', 'username displayName email');
      
      emitNotification(booking.customer._id, {
        _id: notification._id,
        type: 'booking_confirmed',
        title: notification.title,
        message: notification.message,
        bookingId: fullBooking._id,
        bookingData: {
          _id: fullBooking._id,
          checkInDate: fullBooking.checkInDate,
          checkOutDate: fullBooking.checkOutDate,
          pet: fullBooking.pet,
          zone: fullBooking.zone,
          totalPrice: fullBooking.totalPrice,
          services: fullBooking.services,
          status: fullBooking.status
        },
        read: false,
        createdAt: notification.createdAt
      });
    }
    
    await booking.save();
    await booking.populate('zone', 'zoneName');
    
    emitPetUpdate('pet-status-updated', {
      bookingId: booking._id,
      pet: booking.pet,
      customer: booking.customer,
      zone: booking.zone,
      petStatus: booking.petStatus,
      status: booking.status,
    }, booking.customer?._id);
    
    res.json({
      success: true,
      message: "Booking status updated successfully",
      data: { booking }
    });
  } catch (error) {
    console.error('Error updating booking status:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to update booking status" 
    });
  }
});


// 8
router.put("/:id/check-in", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const {
      checkInWeight,
      notes,
      vaccineRecorded,
      vaccineDate,
      vaccineTypes,
      zoneId,
      additionalCharges = [],
      forceZoneUpdate = false
    } = req.body;

    const booking = await Booking.findById(req.params.id)
      .populate('pet')
      .populate('customer');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (booking.status !== 'confirmed') {
      return res.status(400).json({
        success: false,
        message: "Booking must be confirmed first"
      });
    }
    
    if (!booking.timeViolation) {
      booking.timeViolation = {
        lateCheckIn: { minutes: 0, fee: 0 },
        earlyCheckOut: { minutes: 0, refund: 0 },
        lateCheckOut: { minutes: 0, fee: 0 }
      };
    }
    
    if (!booking.scheduledCheckIn) {
      booking.scheduledCheckIn = new Date(`${booking.checkInDate.toISOString().split('T')[0]}T${booking.checkInTime || '10:00'}:00`);
    }
    
    const now = new Date();
    const violation = calculateTimeViolation(booking.scheduledCheckIn, now, 'checkIn');
    
    booking.timeViolation.lateCheckIn = booking.timeViolation.lateCheckIn || { minutes: 0, fee: 0 };
    booking.timeViolation.earlyCheckOut = booking.timeViolation.earlyCheckOut || { minutes: 0, refund: 0 };
    booking.timeViolation.lateCheckOut = booking.timeViolation.lateCheckOut || { minutes: 0, fee: 0 };
    
    if (violation?.fee) {
      booking.timeViolation.lateCheckIn = {
        minutes: violation.minutes,
        fee: violation.fee
      };
      booking.totalPrice = (booking.totalPrice || 0) + violation.fee;
    } else {
      booking.timeViolation.lateCheckIn = { minutes: 0, fee: 0 };
    }
    
    const weightValue = typeof checkInWeight === 'number' ? checkInWeight : parseFloat(checkInWeight);
    if (Number.isNaN(weightValue) || weightValue <= 0) {
      return res.status(400).json({
        success: false,
        message: "Actual weight is required"
      });
    }

    const currentZoneId = booking.zone ? booking.zone.toString() : null;
    let currentZoneDoc = null;
    let previousZoneName = null;
    if (currentZoneId) {
      currentZoneDoc = await PetZone.findById(currentZoneId);
      previousZoneName = currentZoneDoc?.zoneName || null;
    }

    let targetZone = null;
    let recommendedZone = null;
    let zoneChangeReason = null;
    const forceUpdateFlag = typeof forceZoneUpdate === 'string' ? forceZoneUpdate === 'true' : Boolean(forceZoneUpdate);

    if (zoneId) {
      targetZone = await PetZone.findById(zoneId);
      if (!targetZone) {
        return res.status(404).json({
          success: false,
          message: "Zone not found"
        });
      }
      if (!targetZone.petTypes.includes(booking.pet.type)) {
        return res.status(400).json({
          success: false,
          message: "Zone is not suitable for this pet type"
        });
      }
    } else {
      const recommendedZoneName = resolveZoneNameByWeight(booking.pet?.type, weightValue);
      if (recommendedZoneName) {
        recommendedZone = await PetZone.findOne({ zoneName: recommendedZoneName });
      }
      if (recommendedZone) {
        targetZone = recommendedZone;
        const recommendedZoneId = recommendedZone._id.toString();
        if (currentZoneId && currentZoneId !== recommendedZoneId) {
          if (!forceUpdateFlag) {
            return res.status(409).json({
              success: false,
              requiresZoneConfirmation: true,
              recommendedZone: {
                _id: recommendedZone._id,
                zoneName: recommendedZone.zoneName
              },
              currentZone: currentZoneId ? {
                _id: currentZoneId,
                zoneName: previousZoneName
              } : null,
              message: "Pet weight exceeds limit. Zone will be updated."
            });
          }
          zoneChangeReason = 'auto';
        } else if (!currentZoneId) {
          zoneChangeReason = 'auto';
        }
      }
    }

    if (!targetZone && currentZoneDoc) {
      targetZone = currentZoneDoc;
    }

    if (!targetZone) {
      return res.status(400).json({
        success: false,
        message: "No suitable zone found for check-in"
      });
    }

    if (!targetZone.petTypes.includes(booking.pet.type)) {
      return res.status(400).json({
        success: false,
        message: "Zone is not suitable for this pet type"
      });
    }

    const targetZoneId = targetZone._id.toString();
    const isDifferentZone = !currentZoneId || currentZoneId !== targetZoneId;
    let zoneChangeMeta = null;

    if (isDifferentZone) {
      if (currentZoneId) {
        try {
          await decrementZoneOccupancy(currentZoneId);
        } catch (error) {
          console.error('Error releasing previous zone occupancy:', error);
        }
      }
      try {
        await incrementZoneOccupancy(targetZoneId);
      } catch (zoneError) {
        if (currentZoneId) {
          try {
            await incrementZoneOccupancy(currentZoneId);
          } catch (restoreError) {
            console.error('Error restoring previous zone occupancy:', restoreError);
          }
        }
        return res.status(409).json({
          success: false,
          message: "Zone is full, please choose another date"
        });
      }
      zoneChangeReason = zoneChangeReason || (zoneId ? 'manual' : 'auto');
      booking.zone = targetZoneId;
      zoneChangeMeta = {
        reason: zoneChangeReason,
        previousZoneId: currentZoneId,
        previousZoneName,
        newZoneId: targetZoneId,
        newZoneName: targetZone.zoneName
      };
    } else {
      booking.zone = targetZoneId;
      if (zoneChangeReason) {
        zoneChangeMeta = {
          reason: zoneChangeReason,
          previousZoneId: currentZoneId,
          previousZoneName,
          newZoneId: targetZoneId,
          newZoneName: targetZone.zoneName
        };
      }
    }

    const petUpdate = { weight: weightValue, zone: targetZoneId };
    await Pet.updateOne(
      { _id: booking.pet._id },
      { $set: petUpdate }
    );
    if (booking.pet) {
      booking.pet.weight = weightValue;
      booking.pet.zone = targetZoneId;
    }

    const sanitizedCharges = Array.isArray(additionalCharges) ? additionalCharges : [];
    const newlyAddedCharges = [];
    let chargesTotal = 0;

    for (const rawCharge of sanitizedCharges) {
      if (!rawCharge) {
        continue;
      }
      const reason = rawCharge.reason ? String(rawCharge.reason).trim() : '';
      if (!reason) {
        continue;
      }
      const amountValue = typeof rawCharge.amount === 'number' ? rawCharge.amount : parseFloat(rawCharge.amount);
      if (Number.isNaN(amountValue) || amountValue <= 0) {
        continue;
      }
      const noteValue = rawCharge.note ? String(rawCharge.note).trim() : undefined;
      const chargeRecord = booking.addAdditionalCharge({
        reason,
        amount: amountValue,
        note: noteValue
      }, {
        userId: req.user.userId,
        role: req.user.role
      });
      newlyAddedCharges.push(chargeRecord);
      chargesTotal += chargeRecord.amount;
    }

    if (chargesTotal > 0) {
      booking.totalPrice = (booking.totalPrice || 0) + chargesTotal;
    }

    booking.status = 'checked-in';
    const scheduledStatus = getScheduledPetStatus(now);
    booking.petStatus = booking.petStatus || {};
    booking.petStatus.currentStatus = scheduledStatus;
    booking.petStatus.lastUpdated = now;
    booking.petStatus.updatedBy = 'system';
    booking.petStatus.updatedByUser = null;
    booking.petStatus.manualOverride = false;
    booking.petStatus.manualOverrideUntil = null;
    booking.petStatus.history = booking.petStatus.history || [];
    booking.petStatus.history.push({
      status: scheduledStatus,
      timestamp: now,
      updatedBy: 'system',
      updatedByUser: null
    });
    booking.actualCheckInTime = now;
    booking.checkInWeight = weightValue;
    if (notes) {
      const noteText = typeof notes === 'string' ? notes.trim() : notes;
      const separator = booking.internalNotes ? '\n' : '';
      booking.internalNotes = `${booking.internalNotes || ''}${separator}Check-in: ${noteText}`;
    }
    
    if (vaccineRecorded && vaccineDate) {
      booking.vaccineRecorded = true;
      booking.vaccineRecordedDate = vaccineDate;
      booking.vaccineTypes = vaccineTypes || [];
      booking.vaccineRecordedBy = req.user.userId;
    }
    
    await booking.save();
    await booking.populate([
      { path: 'zone', select: 'zoneName capacity occupied' },
      { path: 'additionalCharges.createdBy', select: 'displayName username role' }
    ]);
    
    emitPetUpdate('pet-status-updated', {
      bookingId: booking._id,
      pet: booking.pet,
      customer: booking.customer,
      zone: booking.zone,
      petStatus: booking.petStatus,
      status: booking.status,
    }, booking.customer?._id);

    const addedChargesResponse = newlyAddedCharges.map(charge => ({
      _id: charge._id,
      reason: charge.reason,
      amount: charge.amount,
      status: charge.status,
      note: charge.note,
      createdAt: charge.createdAt
    }));
    
    if (vaccineRecorded && booking.pet?.status === 'approved_with_vaccine_required') {
      const Pet = require('../models/Pet');
      await Pet.updateOne(
        { _id: booking.pet._id },
        { $set: { status: 'approved' } }
      );
    }
    
    res.json({
      success: true,
      message: "Check-in successful",
      data: {
        booking,
        zoneChange: zoneChangeMeta,
        addedCharges: addedChargesResponse
      }
    });
  } catch (error) {
    console.error('Error checking in:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to check in" 
    });
  }
});


// 9
router.get("/:id/additional-charges", authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const booking = await Booking.findById(id)
      .select('customer additionalCharges additionalChargesSummary outstandingBalance totalPrice finalPrice')
      .populate([
        { path: 'additionalCharges.createdBy', select: 'displayName username role' },
        { path: 'additionalCharges.reviewedBy', select: 'displayName username role' },
        { path: 'additionalCharges.paidBy', select: 'displayName username role' }
      ]);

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

    res.json({
      success: true,
      data: {
        bookingId: booking._id,
        charges: booking.additionalCharges,
        summary: booking.additionalChargesSummary,
        outstandingBalance: booking.outstandingBalance,
        totalPrice: booking.totalPrice,
        finalPrice: booking.finalPrice
      }
    });
  } catch (error) {
    console.error('Error fetching additional charges:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch additional charges"
    });
  }
});


// 10
router.post("/:id/additional-charges", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid booking ID"
      });
    }

    const { reason, amount, note, status } = req.body;
    if (!reason || amount === undefined || amount === null) {
      return res.status(400).json({
        success: false,
        message: "Reason and amount are required"
      });
    }

    const numericAmount = typeof amount === 'number' ? amount : parseFloat(amount);
    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid charge amount"
      });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const trimmedReason = String(reason).trim();
    if (!trimmedReason) {
      return res.status(400).json({
        success: false,
        message: "Reason is required"
      });
    }

    const allowedStatuses = ['pending', 'paid', 'void'];
    const normalizedStatus = status && allowedStatuses.includes(status) ? status : 'pending';

    const charge = booking.addAdditionalCharge({
      reason: trimmedReason,
      amount: numericAmount,
      note: note ? String(note).trim() : undefined,
      status: normalizedStatus
    }, {
      userId: req.user.userId,
      role: req.user.role
    });

    if (normalizedStatus === 'paid') {
      charge.paidAt = new Date();
      charge.paidBy = req.user.userId;
    }

    const contribution = normalizedStatus === 'void' ? 0 : numericAmount;
    if (contribution !== 0) {
      booking.totalPrice = (booking.totalPrice || 0) + contribution;
    }

    await booking.save();
    await booking.populate([
      { path: 'additionalCharges.createdBy', select: 'displayName username role' },
      { path: 'additionalCharges.reviewedBy', select: 'displayName username role' },
      { path: 'additionalCharges.paidBy', select: 'displayName username role' }
    ]);

    res.status(201).json({
      success: true,
      message: "Additional charge added",
      data: {
        bookingId: booking._id,
        charges: booking.additionalCharges,
        summary: booking.additionalChargesSummary,
        outstandingBalance: booking.outstandingBalance,
        totalPrice: booking.totalPrice,
        finalPrice: booking.finalPrice
      }
    });
  } catch (error) {
    console.error('Error adding additional charge:', error);
    res.status(500).json({
      success: false,
      message: "Failed to add additional charge"
    });
  }
});


// 11
router.patch("/:id/additional-charges/:chargeId", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { id, chargeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(chargeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid identifier"
      });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const charge = booking.additionalCharges.id(chargeId);
    if (!charge) {
      return res.status(404).json({
        success: false,
        message: "Charge not found"
      });
    }

    const isAdmin = req.user.role === 'admin';
    const previousAmount = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
    const previousStatus = charge.status;

    if (req.body.reason !== undefined) {
      if (!isAdmin) {
        return res.status(403).json({
          success: false,
          message: "Only admin can change charge reason"
        });
      }
      const newReason = String(req.body.reason).trim();
      if (!newReason) {
        return res.status(400).json({
          success: false,
          message: "Reason cannot be empty"
        });
      }
      charge.reason = newReason;
    }

    if (req.body.amount !== undefined) {
      if (!isAdmin) {
        return res.status(403).json({
          success: false,
          message: "Only admin can change charge amount"
        });
      }
      const newAmount = typeof req.body.amount === 'number' ? req.body.amount : parseFloat(req.body.amount);
      if (Number.isNaN(newAmount) || newAmount < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid charge amount"
        });
      }
      charge.amount = newAmount;
    }

    if (req.body.status !== undefined) {
      const statusValue = String(req.body.status);
      const allowedStatuses = ['pending', 'paid', 'void'];
      if (!allowedStatuses.includes(statusValue)) {
        return res.status(400).json({
          success: false,
          message: "Invalid status"
        });
      }
      if (statusValue !== charge.status) {
        if (statusValue === 'paid') {
          charge.paidAt = new Date();
          charge.paidBy = req.user.userId;
        } else if (charge.status === 'paid') {
          charge.paidAt = null;
          charge.paidBy = null;
        }
        charge.status = statusValue;
      }
    }

    if (req.body.note !== undefined) {
      const noteValue = req.body.note ? String(req.body.note).trim() : undefined;
      charge.note = noteValue;
    }

    if (req.body.markReviewed === true) {
      charge.reviewedBy = req.user.userId;
      charge.reviewedAt = new Date();
    } else if (req.body.markReviewed === false && isAdmin) {
      charge.reviewedBy = undefined;
      charge.reviewedAt = undefined;
    }

    charge.updatedAt = new Date();

    const updatedAmount = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
    const beforeContribution = previousStatus === 'void' ? 0 : previousAmount;
    const afterContribution = charge.status === 'void' ? 0 : updatedAmount;
    const delta = afterContribution - beforeContribution;
    if (delta !== 0) {
      booking.totalPrice = Math.max(0, (booking.totalPrice || 0) + delta);
    }

    await booking.save();
    await booking.populate([
      { path: 'additionalCharges.createdBy', select: 'displayName username role' },
      { path: 'additionalCharges.reviewedBy', select: 'displayName username role' },
      { path: 'additionalCharges.paidBy', select: 'displayName username role' }
    ]);

    res.json({
      success: true,
      message: "Additional charge updated",
      data: {
        bookingId: booking._id,
        charges: booking.additionalCharges,
        summary: booking.additionalChargesSummary,
        outstandingBalance: booking.outstandingBalance,
        totalPrice: booking.totalPrice,
        finalPrice: booking.finalPrice
      }
    });
  } catch (error) {
    console.error('Error updating additional charge:', error);
    res.status(500).json({
      success: false,
      message: "Failed to update additional charge"
    });
  }
});


// 12
router.delete("/:id/additional-charges/:chargeId", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { id, chargeId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id) || !mongoose.Types.ObjectId.isValid(chargeId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid identifier"
      });
    }

    const booking = await Booking.findById(id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    const charge = booking.additionalCharges.id(chargeId);
    if (!charge) {
      return res.status(404).json({
        success: false,
        message: "Charge not found"
      });
    }

    const chargeAmount = typeof charge.amount === 'number' ? charge.amount : parseFloat(charge.amount) || 0;
    const contribution = charge.status === 'void' ? 0 : chargeAmount;
    booking.additionalCharges = booking.additionalCharges.filter(item => item._id.toString() !== chargeId);
    if (contribution !== 0) {
      booking.totalPrice = Math.max(0, (booking.totalPrice || 0) - contribution);
    }

    await booking.save();
    await booking.populate([
      { path: 'additionalCharges.createdBy', select: 'displayName username role' },
      { path: 'additionalCharges.reviewedBy', select: 'displayName username role' },
      { path: 'additionalCharges.paidBy', select: 'displayName username role' }
    ]);

    res.json({
      success: true,
      message: "Additional charge removed",
      data: {
        bookingId: booking._id,
        charges: booking.additionalCharges,
        summary: booking.additionalChargesSummary,
        outstandingBalance: booking.outstandingBalance,
        totalPrice: booking.totalPrice,
        finalPrice: booking.finalPrice
      }
    });
  } catch (error) {
    console.error('Error deleting additional charge:', error);
    res.status(500).json({
      success: false,
      message: "Failed to delete additional charge"
    });
  }
});


const completeCheckoutHandler = async (req, res) => {
  try {
    const { checkOutWeight, notes, actualCheckOutTime, hoursLate, overtimeFee, additionalCharges = [] } = req.body;
    const booking = await Booking.findById(req.params.id)
      .populate('pet')
      .populate('customer');
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    if (booking.status !== 'checked-in') {
      return res.status(400).json({
        success: false,
        message: "Booking must be checked-in first"
      });
    }
    if (!booking.timeViolation) {
      booking.timeViolation = {
        lateCheckIn: { minutes: 0, fee: 0 },
        earlyCheckOut: { minutes: 0, refund: 0 },
        lateCheckOut: { minutes: 0, fee: 0 }
      };
    }
    if (!booking.scheduledCheckOut) {
      booking.scheduledCheckOut = new Date(`${booking.checkOutDate.toISOString().split('T')[0]}T${booking.checkOutTime || '10:00'}:00`);
    }
    const resolvedActualCheckOut = actualCheckOutTime ? new Date(actualCheckOutTime) : new Date();
    booking.status = 'checked-out';
    if (booking.petStatus) {
      booking.petStatus.currentStatus = null;
      booking.petStatus.lastUpdated = resolvedActualCheckOut;
      booking.petStatus.updatedBy = 'system';
      booking.petStatus.updatedByUser = null;
      booking.petStatus.manualOverride = false;
      booking.petStatus.manualOverrideUntil = null;
    }
    booking.actualCheckOutTime = resolvedActualCheckOut;
    if (checkOutWeight !== undefined) {
      booking.checkOutWeight = checkOutWeight;
    }
    const violation = calculateTimeViolation(booking.scheduledCheckOut, resolvedActualCheckOut, 'checkOut');
    booking.timeViolation.lateCheckIn = booking.timeViolation.lateCheckIn || { minutes: 0, fee: 0 };
    booking.timeViolation.earlyCheckOut = booking.timeViolation.earlyCheckOut || { minutes: 0, refund: 0 };
    booking.timeViolation.lateCheckOut = booking.timeViolation.lateCheckOut || { minutes: 0, fee: 0 };
    if (violation?.fee) {
      booking.timeViolation.lateCheckOut = {
        minutes: violation.minutes,
        fee: violation.fee
      };
      booking.totalPrice = (booking.totalPrice || 0) + violation.fee;
    } else {
      booking.timeViolation.lateCheckOut = { minutes: 0, fee: 0 };
    }
    if (violation && violation.type === 'earlyCheckOut') {
      booking.timeViolation.earlyCheckOut = {
        minutes: violation.minutes,
        refund: violation.refund || 0
      };
    } else {
      booking.timeViolation.earlyCheckOut = { minutes: 0, refund: 0 };
    }
    if (hoursLate && hoursLate > 0 && !violation) {
      booking.hoursLate = hoursLate;
      booking.overtimeFee = overtimeFee || (hoursLate * 50);
      booking.totalPrice = (booking.totalPrice || 0) + booking.overtimeFee;
    } else {
      if (!hoursLate || hoursLate <= 0) {
        booking.hoursLate = 0;
        booking.overtimeFee = 0;
      }
    }
    if (notes) {
      const separator = booking.internalNotes ? '\n' : '';
      booking.internalNotes = `${booking.internalNotes || ''}${separator}Check-out: ${notes}`;
    }

    // Handle additional charges during check-out
    const sanitizedCharges = Array.isArray(additionalCharges) ? additionalCharges : [];
    const newlyAddedCharges = [];
    let chargesTotal = 0;

    for (const rawCharge of sanitizedCharges) {
      if (!rawCharge) {
        continue;
      }
      const reason = rawCharge.reason ? String(rawCharge.reason).trim() : '';
      if (!reason) {
        continue;
      }
      const amountValue = typeof rawCharge.amount === 'number' ? rawCharge.amount : parseFloat(rawCharge.amount);
      if (Number.isNaN(amountValue) || amountValue <= 0) {
        continue;
      }
      const noteValue = rawCharge.note ? String(rawCharge.note).trim() : undefined;
      const chargeRecord = booking.addAdditionalCharge({
        reason,
        amount: amountValue,
        note: noteValue
      }, {
        userId: req.user.userId,
        role: req.user.role
      });
      newlyAddedCharges.push(chargeRecord);
      chargesTotal += chargeRecord.amount;
    }

    if (chargesTotal > 0) {
      booking.totalPrice = (booking.totalPrice || 0) + chargesTotal;
    }

    await booking.save();
    await booking.populate([
      { path: 'zone' },
      { path: 'additionalServices.service' },
      { path: 'additionalVaccines.vaccineType' },
      { path: 'payment' },
      { path: 'additionalCharges.createdBy', select: 'displayName username role' }
    ]);
    emitPetUpdate('pet-status-updated', {
      bookingId: booking._id,
      pet: booking.pet,
      customer: booking.customer,
      zone: booking.zone,
      petStatus: booking.petStatus,
      status: booking.status
    }, booking.customer?._id);
    let updatedCustomer = null;
    try {
      const customer = await User.findById(booking.customer._id);
      if (customer) {
        updatedCustomer = await customer.updateBookingStats(booking.totalPrice || 0, resolvedActualCheckOut);
      }
    } catch (statsError) {
      console.error('⚠️ Error updating customer stats:', statsError);
    }
    if (booking.zone) {
      try {
        await decrementZoneOccupancy(booking.zone);
        await Pet.updateOne(
          { _id: booking.pet._id },
          { $set: { zone: null } }
        );
      } catch (zoneError) {
        console.error('Error updating zone occupancy on check-out:', zoneError);
      }
    }
    let petDoc = null;
    try {
      petDoc = await Pet.findById(booking.pet._id);
      if (petDoc) {
        petDoc.history.push({
          checkInDate: booking.actualCheckInTime,
          checkOutDate: booking.actualCheckOutTime,
          duration: booking.duration,
          checkInWeight: booking.checkInWeight,
          checkOutWeight: booking.checkOutWeight,
          basePrice: booking.basePrice,
          additionalServices: booking.additionalServices,
          additionalCharges: booking.additionalCharges,
          totalPrice: booking.totalPrice,
          outstandingBalance: booking.outstandingBalance,
          status: 'checked-out',
          petStatus: booking.healthStatus || 'healthy',
          activities: Array.isArray(booking.dailyActivities) ? booking.dailyActivities.flatMap(d => d.activities) : [],
          booking: booking._id
        });
        petDoc.isActive = false;
        petDoc.archivedAt = new Date();
        petDoc.zone = null;
        petDoc.boardingStartDate = null;
        petDoc.boardingEndDate = null;
        petDoc.boardingDays = 0;
        await petDoc.save();
      }
    } catch (petError) {
      console.error('Error updating pet after check-out:', petError);
    }
    try {
      const fullBooking = await Booking.findById(booking._id)
        .populate('customer')
        .populate('pet')
        .populate('zone')
        .populate('additionalServices.service')
        .populate('additionalVaccines.vaccineType')
        .populate('payment')
        .populate('additionalCharges.createdBy', 'displayName username role')
        .populate('additionalCharges.paidBy', 'displayName username role');
      if (fullBooking) {
        const historyOptions = {};
        if (updatedCustomer && updatedCustomer.bookingStats) {
          historyOptions.visitNumber = updatedCustomer.bookingStats.totalVisits || 0;
          historyOptions.isPromotionEligible = updatedCustomer.bookingStats.isPromotionEligible || false;
        }
        await createBoardingHistory(fullBooking, historyOptions);
      }
    } catch (historyError) {
      console.error('⚠️ Error creating booking history:', historyError);
    }
    await Notification.create({
      user: booking.customer._id,
      type: 'review_reminder',
      title: '⭐ แบ่งปันประสบการณ์ของคุณ',
      message: `ขอบคุณที่ใช้บริการ! กรุณาแสดงความคิดเห็นเกี่ยวกับการฝาก ${petDoc?.name || booking.pet.name}`,
      relatedData: {
        booking: booking._id,
        pet: petDoc?._id || booking.pet._id
      }
    });

    const addedChargesResponse = newlyAddedCharges.map(charge => ({
      _id: charge._id,
      reason: charge.reason,
      amount: charge.amount,
      status: charge.status,
      note: charge.note,
      createdAt: charge.createdAt
    }));

    res.json({
      success: true,
      message: "Check-out successful",
      data: {
        booking,
        addedCharges: addedChargesResponse
      }
    });
  } catch (error) {
    console.error('Error checking out:', error);
    res.status(500).json({
      success: false,
      message: "Failed to check out"
    });
  }
};

// 13
router.put("/:id/check-out", authenticateToken, authorizeRole('staff', 'admin'), completeCheckoutHandler);
// 14
router.post("/:id/complete-checkout", authenticateToken, authorizeRole('staff', 'admin'), completeCheckoutHandler);
// 15
router.post("/:id/update-pet-status", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { status } = req.body;
    if (!status || !PET_STATUS_OPTIONS.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status"
      });
    }

    const booking = await Booking.findById(req.params.id)
      .populate('pet', 'name type petImage owner')
      .populate('customer', 'displayName username phone email');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    if (booking.status !== 'checked-in') {
      return res.status(400).json({
        success: false,
        message: "Pet must be checked-in"
      });
    }

    const now = new Date();
    booking.petStatus = booking.petStatus || {};
    booking.petStatus.currentStatus = status;
    booking.petStatus.lastUpdated = now;
    booking.petStatus.updatedBy = req.user.role;
    booking.petStatus.updatedByUser = req.user.userId;
    booking.petStatus.manualOverride = true;
    booking.petStatus.manualOverrideUntil = addMinutes(now, 15);
    booking.petStatus.history = booking.petStatus.history || [];
    booking.petStatus.history.push({
      status,
      timestamp: now,
      updatedBy: req.user.role,
      updatedByUser: req.user.userId
    });

    await booking.save();
    await booking.populate('zone', 'zoneName');

    emitPetUpdate('pet-status-updated', {
      bookingId: booking._id,
      pet: booking.pet,
      customer: booking.customer,
      zone: booking.zone,
      status: booking.status,
      petStatus: booking.petStatus,
    }, booking.customer?._id);

    res.json({
      success: true,
      message: "Pet status updated",
      data: {
        petStatus: booking.petStatus
      }
    });
  } catch (error) {
    console.error('Error updating pet status:', error);
    res.status(500).json({
      success: false,
      message: "Failed to update pet status"
    });
  }
});

// 16
router.post("/auto-update-pet-statuses", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const result = await autoUpdatePetStatuses();
    if (!result.success) {
      return res.status(500).json({
        success: false,
        message: "Failed to auto update pet statuses",
        error: result.error
      });
    }

    res.json({
      success: true,
      message: "Pet statuses updated",
      data: {
        updated: result.updatedCount,
        total: result.total
      }
    });
  } catch (error) {
    console.error('Error running auto update for pet statuses:', error);
    res.status(500).json({
      success: false,
      message: "Failed to auto update pet statuses"
    });
  }
});


// 17
router.post("/:id/activity", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { activities, notes, photos } = req.body;
    
    const booking = await Booking.findById(req.params.id);
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (booking.status !== 'checked-in') {
      return res.status(400).json({
        success: false,
        message: "Can only add activities for checked-in bookings"
      });
    }
    
    booking.dailyActivities.push({
      date: new Date(),
      activities,
      notes,
      photos,
      recordedBy: req.user.userId
    });
    
    await booking.save();
    
    res.json({
      success: true,
      message: "Activity added successfully",
      data: { booking }
    });
  } catch (error) {
    console.error('Error adding activity:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to add activity" 
    });
  }
});

// 18
router.put("/:id/request-cancellation", authenticateToken, async (req, res) => {
  try {
    const { reason } = req.body;
    
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Reason for cancellation is required"
      });
    }
    
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'username email displayName phone')
      .populate('pet', 'name type');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (req.user.role === 'user' && booking.customer._id.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }
    
    if (booking.status !== 'confirmed') {
      return res.status(400).json({
        success: false,
        message: "Cannot request cancellation for this booking"
      });
    }
    
    if (booking.cancellationRequest && booking.cancellationRequest.status === 'pending') {
      return res.status(400).json({
        success: false,
        message: "A cancellation request is already pending for this booking"
      });
    }
    
    // Calculate refund information for reference
    const refundPolicy = calculateRefundPolicy(booking.checkInDate, new Date());
    const estimatedBasePrice = typeof booking.finalPrice === 'number'
      ? booking.finalPrice
      : (booking.payment?.amount ?? booking.totalPrice ?? 0);
    const estimatedRefundAmount = calculateRefundAmount(estimatedBasePrice, refundPolicy.refundPercentage);
    
    // Initialize cancellation request if it doesn't exist
    if (!booking.cancellationRequest) {
      booking.cancellationRequest = {};
    }
    
    // Create cancellation request
    booking.cancellationRequest = {
      status: 'pending',
      reason: reason.trim(),
      submittedAt: new Date(),
      submittedBy: req.user.userId
    };
    
    await booking.save();
    
    // Notify customer that request was submitted
    const customerNotification = new Notification({
      user: booking.customer._id,
      type: 'cancellation_request_submitted',
      title: '📌 Cancellation Request Submitted',
      message: `Your cancellation request for ${booking.pet.name} has been submitted. Please wait for admin approval.`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id
      },
      channels: ['in-app'],
      priority: 'medium'
    });
    await customerNotification.save();
    
    // Notify all admin/staff of pending cancellation request
    const staffUsers = await User.find({ role: { $in: ['admin', 'staff'] } });
    for (const staff of staffUsers) {
      const staffNotification = new Notification({
        user: staff._id,
        type: 'cancellation_request_pending',
        title: '⚠️ Cancellation Request Pending',
        message: `${booking.customer.displayName} requested to cancel booking for ${booking.pet.name}. Reason: "${reason.trim().substring(0, 50)}..." Potential refund: ${refundPolicy.refundPercentage}%`,
        relatedData: {
          booking: booking._id,
          pet: booking.pet._id,
          customer: booking.customer._id
        },
        channels: ['in-app'],
        priority: 'high'
      });
      await staffNotification.save();
    }
    
    // Emit real-time notification
    emitNotification('staff', {
      type: 'cancellation_request_pending',
      booking: booking._id,
      customer: booking.customer.displayName,
      pet: booking.pet.name
    });
    
    res.json({
      success: true,
      message: "Cancellation request submitted successfully. Awaiting admin approval.",
      data: {
        booking,
        cancellationRequest: booking.cancellationRequest,
        estimatedRefund: {
          percentage: refundPolicy.refundPercentage,
          amount: estimatedRefundAmount,
          category: refundPolicy.refundCategory
        }
      }
    });
  } catch (error) {
    console.error('Error requesting cancellation:', error);
    res.status(500).json({
      success: false,
      message: "Failed to request cancellation"
    });
  }
});


// 19
router.put("/:id/approve-cancellation", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('pet', '_id vaccineStatusInfo name')
      .populate('customer', 'username email displayName phone _id')
      .populate('additionalVaccines.vaccineType', 'name')
      .populate('payment');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (!booking.cancellationRequest || booking.cancellationRequest.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: "This booking does not have a pending cancellation request"
      });
    }
    
    const petId = booking.pet?._id || null;
    const petName = booking.pet?.name || '';
    const customerId = booking.customer?._id || booking.customer || null;
    const customerDisplayName = booking.customer?.displayName || booking.customer?.username || 'customer';
    const bookingId = booking._id;

    const cancellationSubmittedAt = booking.cancellationRequest?.submittedAt || new Date();
    const isCustomerInitiated = customerId && booking.cancellationRequest?.submittedBy && booking.cancellationRequest.submittedBy.toString() === customerId.toString();

    const refundBaseAmount = typeof booking.finalPrice === 'number'
      ? booking.finalPrice
      : (booking.payment?.amount ?? booking.totalPrice ?? 0);

    let refundPolicy = null;
    let refundPercentage = 100;
    let refundDaysRemaining = null;
    let refundReason = 'Full refund - Cancellation initiated by staff due to internal issue';

    if (isCustomerInitiated) {
      refundPolicy = calculateRefundPolicy(booking.checkInDate, cancellationSubmittedAt);
      refundPercentage = refundPolicy.refundPercentage;
      refundDaysRemaining = refundPolicy.daysRemaining;
      refundReason = getRefundReason(refundPolicy.daysRemaining);
    }

    const refundAmount = calculateRefundAmount(refundBaseAmount, refundPercentage);
    const refundType = isCustomerInitiated ? 'customer_cancellation' : 'admin_refusal';
    const refundDetails = {
      amount: refundAmount,
      percentage: refundPercentage,
      reason: refundReason,
      daysRemaining: refundDaysRemaining,
      type: refundType,
      baseAmount: refundBaseAmount
    };
    
    booking.status = 'cancelled';
    booking.cancellationReason = booking.cancellationRequest.reason;
    booking.cancelledAt = new Date();
    booking.cancelledBy = booking.cancellationRequest.submittedBy;

    booking.cancellationRequest.status = 'approved';
    booking.cancellationRequest.approvedAt = new Date();
    booking.cancellationRequest.approvedBy = req.user.userId;

    await booking.save();

    if (booking.payment && booking.paymentStatus === 'paid' && refundAmount > 0) {
      const paymentDoc = typeof booking.payment.processRefundWithPolicy === 'function'
        ? booking.payment
        : await Payment.findById(booking.payment);
      if (paymentDoc) {
        await paymentDoc.processRefundWithPolicy(
          refundAmount,
          refundReason,
          refundType,
          refundPercentage,
          refundDaysRemaining,
          req.user.userId
        );
      }
    }

    const deletionTime = new Date(Date.now() + 10 * 60 * 1000);

    if (petId) {
      await Pet.findByIdAndUpdate(petId, { pendingDeletionAt: deletionTime });
    }

    setTimeout(async () => {
      try {
        if (!petId) {
          return;
        }
        const petRecord = await Pet.findById(petId);
        if (!petRecord) {
          return;
        }
        if (petRecord.pendingDeletionAt && petRecord.pendingDeletionAt > new Date()) {
          return;
        }
        await Pet.deleteOne({ _id: petId });

        if (customerId) {
          const deletionNotification = new Notification({
            user: customerId,
            type: 'pet_deleted',
            title: 'ข้อมูลสัตว์เลี้ยงถูกลบแล้ว',
            message: 'ข้อมูลสัตว์เลี้ยงของท่านถูกลบออกจากระบบแล้ว',
            relatedData: {
              booking: bookingId,
              pet: petId,
              petId: petId
            },
            channels: ['in-app'],
            priority: 'medium'
          });
          await deletionNotification.save();

          emitNotification(customerId.toString(), {
            type: 'pet_deleted',
            booking: bookingId,
            petId: petId,
            petName: petName,
            message: 'ข้อมูลสัตว์เลี้ยงของท่านถูกลบออกจากระบบแล้ว'
          });
        }

        console.log(`Pet ${petId} (${petName}) deleted after cancellation of booking ${bookingId}`);
      } catch (error) {
        console.error('Error deleting pet after cancellation:', error);
      }
    }, 10 * 60 * 1000);
    
    const hasAdditionalVaccines = Array.isArray(booking.additionalVaccines) && booking.additionalVaccines.length > 0;
    if (booking.pet && hasAdditionalVaccines) {
      const pet = await Pet.findById(booking.pet._id).select('vaccineStatusInfo');
      if (pet) {
        const vaccineStatusInfo = pet.vaccineStatusInfo || {};
        const defaultCodes = ['VA', 'VB', 'VC', 'VD', 'VE', 'VF', 'VG'];
        defaultCodes.forEach(code => {
          if (!vaccineStatusInfo[code]) {
            vaccineStatusInfo[code] = { status: 'not-administered', pendingSince: null };
          }
        });

        const vaccineCodeMap = {
          Rabies: 'VA',
          DHPP: 'VB',
          DHPPV: 'VB',
          FeLV: 'VC',
          Calicivirus: 'VD',
          Panleukopenia: 'VE',
          'Feline Leukemia': 'VF',
          Additional: 'VG'
        };

        booking.additionalVaccines.forEach(vaccine => {
          const vaccineName = vaccine?.name || vaccine?.vaccineType?.name || '';
          if (!vaccineName) {
            return;
          }

          let vaccineCode = null;
          for (const [key, code] of Object.entries(vaccineCodeMap)) {
            if (vaccineName.includes(key)) {
              vaccineCode = code;
              break;
            }
          }
          if (!vaccineCode) {
            return;
          }

          if (!vaccineStatusInfo[vaccineCode]) {
            vaccineStatusInfo[vaccineCode] = { status: 'not-administered', pendingSince: null };
          }

          const vaccineRecord = vaccineStatusInfo[vaccineCode];
          if (vaccineRecord.status === 'pending') {
            vaccineRecord.status = 'not-administered';
            vaccineRecord.pendingSince = null;
          }
        });

        pet.vaccineStatusInfo = vaccineStatusInfo;
        await pet.save();
      }
    }
    
    try {
      if (customerId) {
        const customerNotification1 = new Notification({
          user: customerId,
          type: 'cancellation_approved',
          title: 'คำขอยกเลิกถูกอนุมัติ',
          message: 'แอดมินได้อนุมัติคำขอยกเลิกจองแล้ว /คำขอถูกลบคำขอไปแล้ว',
          relatedData: {
            booking: booking._id,
            pet: petId || null
          },
          channels: ['in-app'],
          priority: 'high'
        });
        await customerNotification1.save();
  
        const customerNotification2 = new Notification({
          user: customerId,
          type: 'pet_deletion_scheduled',
          title: 'แจ้งเตือนการลบข้อมูลสัตว์เลี้ยง',
          message: 'ข้อมูลสัตว์เลี้ยงที่ท่านส่งคำขอจะถูกลบในอีก 10 นาที',
          relatedData: {
            booking: booking._id,
            pet: petId || null,
            petId: petId || null,
            deletionTime: deletionTime
          },
          channels: ['in-app'],
          priority: 'high'
        });
        await customerNotification2.save();
      }
  
      if (req.user?.userId) {
        const staffNotification = new Notification({
          user: req.user.userId,
          type: 'cancellation_request_approved',
          title: '✅ Cancellation Approved',
          message: `Cancellation request from ${customerDisplayName} for ${petName || 'their pet'} has been approved. Pet data will be deleted in 10 minutes.`,
          relatedData: {
            booking: booking._id,
            pet: petId || null
          },
          channels: ['in-app'],
          priority: 'medium'
        });
        await staffNotification.save();
      }
  
      if (customerId) {
        emitNotification(customerId.toString(), {
          type: 'cancellation_approved',
          booking: booking._id,
          message: 'แอดมินได้อนุมัติคำขอยกเลิกจองแล้ว /คำขอถูกลบคำขอไปแล้ว'
        });
  
        emitNotification(customerId.toString(), {
          type: 'pet_deletion_scheduled',
          booking: booking._id,
          petId: petId || null,
          deletionTime: deletionTime,
          message: 'ข้อมูลสัตว์เลี้ยงที่ท่านส่งคำขอจะถูกลบในอีก 10 นาที'
        });
      }
    } catch (notificationError) {
      console.error('Error sending cancellation notifications:', notificationError);
    }
    
    res.json({
      success: true,
      message: "Cancellation request approved. Pet data will be deleted in 10 minutes.",
      data: {
        booking,
        refund: refundDetails,
        petDeletion: {
          petId: petId || null,
          petName: petName || null,
          deletionTime: deletionTime
        }
      }
    });
  } catch (error) {
    console.error('Error approving cancellation:', error);
    res.status(500).json({
      success: false,
      message: "Failed to approve cancellation"
    });
  }
});

// 20
router.put("/:id/reject-cancellation", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { reason } = req.body;
    
    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Reason for rejection is required"
      });
    }
    
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'username email displayName phone _id')
      .populate('pet', 'name');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (!booking.cancellationRequest || booking.cancellationRequest.status !== 'pending') {
      return res.status(400).json({
        success: false,
        message: "This booking does not have a pending cancellation request"
      });
    }
    
    // Reject the cancellation request
    booking.cancellationRequest.status = 'rejected';
    booking.cancellationRequest.rejectedAt = new Date();
    booking.cancellationRequest.rejectedBy = req.user.userId;
    booking.cancellationRequest.rejectionReason = reason.trim();
    
    await booking.save();
    
    // Notify customer of rejection
    const customerNotification = new Notification({
      user: booking.customer._id,
      type: 'cancellation_request_rejected',
      title: '❌ Cancellation Request Rejected',
      message: `Your cancellation request has been rejected. Reason: ${reason.trim()}. Your booking remains active.`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id
      },
      channels: ['in-app', 'email'],
      priority: 'high'
    });
    await customerNotification.save();
    
    // Notify staff of rejection action
    const staffNotification = new Notification({
      user: req.user.userId,
      type: 'cancellation_request_rejected',
      title: '❌ Cancellation Rejected',
      message: `Cancellation request from ${booking.customer.displayName} for ${booking.pet.name} has been rejected.`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id
      },
      channels: ['in-app'],
      priority: 'medium'
    });
    await staffNotification.save();
    
    // Emit real-time notifications
    emitNotification(booking.customer._id.toString(), {
      type: 'cancellation_request_rejected',
      booking: booking._id,
      reason: reason.trim()
    });
    
    res.json({
      success: true,
      message: "Cancellation request rejected successfully",
      data: {
        booking,
        rejectionReason: reason.trim()
      }
    });
  } catch (error) {
    console.error('Error rejecting cancellation:', error);
    res.status(500).json({
      success: false,
      message: "Failed to reject cancellation"
    });
  }
});


// 21
router.get("/cancellation-requests/pending", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const pendingCancellations = await Booking.findPendingCancellationRequests();
    
    res.json({
      success: true,
      message: `Found ${pendingCancellations.length} pending cancellation requests`,
      data: {
        cancellationRequests: pendingCancellations,
        total: pendingCancellations.length
      }
    });
  } catch (error) {
    console.error('Error fetching pending cancellation requests:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pending cancellation requests"
    });
  }
});


// 22
router.put("/:id/cancel", authenticateToken, async (req, res) => {
  try {
    const { reason } = req.body;
    
    const booking = await Booking.findById(req.params.id)
      .populate('pet', '_id vaccineStatusInfo')
      .populate('customer', 'username email displayName phone')
      .populate('payment');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    // ตรวจสอบสิทธิ์
    if (req.user.role === 'user' && booking.customer._id.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied"
      });
    }
    
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: "Cannot cancel this booking"
      });
    }
    
    // Calculate refund based on cancellation policy
    const refundPolicy = calculateRefundPolicy(booking.checkInDate, new Date());
    const refundBaseAmount = typeof booking.finalPrice === 'number'
      ? booking.finalPrice
      : (booking.payment?.amount ?? booking.totalPrice ?? 0);
    const refundAmount = calculateRefundAmount(refundBaseAmount, refundPolicy.refundPercentage);
    const refundReason = getRefundReason(refundPolicy.daysRemaining);
    
    // Update booking status
    booking.status = 'cancelled';
    booking.cancellationReason = reason || 'Customer cancellation';
    booking.cancelledAt = new Date();
    booking.cancelledBy = req.user.userId;
    
    await booking.save();
    
    // Process refund if there's an associated payment
    if (booking.payment && booking.paymentStatus === 'paid') {
      const payment = booking.payment;
      await payment.processRefundWithPolicy(
        refundAmount,
        refundReason,
        'customer_cancellation',
        refundPolicy.refundPercentage,
        refundPolicy.daysRemaining,
        req.user.userId
      );
    }
    
    // Reset vaccine status to "not-administered" when booking is cancelled
    if (booking.pet && booking.additionalVaccines.length > 0) {
      const pet = booking.pet;
      
      if (!pet.vaccineStatusInfo) {
        pet.vaccineStatusInfo = {
          VA: { status: 'not-administered' },
          VB: { status: 'not-administered' },
          VC: { status: 'not-administered' },
          VD: { status: 'not-administered' },
          VE: { status: 'not-administered' },
          VF: { status: 'not-administered' },
          VG: { status: 'not-administered' }
        };
      }
      
      const vaccineCodeMap = {
        'Rabies': 'VA',
        'DHPP': 'VB',
        'DHPPV': 'VB',
        'FeLV': 'VC',
        'Calicivirus': 'VD',
        'Panleukopenia': 'VE',
        'Feline Leukemia': 'VF',
        'Additional': 'VG'
      };
      
      // Reset selected vaccines to "not-administered"
      booking.additionalVaccines.forEach(vaccine => {
        let vaccineCode = null;
        for (const [key, code] of Object.entries(vaccineCodeMap)) {
          if (vaccine.name.includes(key)) {
            vaccineCode = code;
            break;
          }
        }
        
        if (vaccineCode && pet.vaccineStatusInfo[vaccineCode].status === 'pending') {
          pet.vaccineStatusInfo[vaccineCode].status = 'not-administered';
          pet.vaccineStatusInfo[vaccineCode].pendingSince = null;
        }
      });
      
      await pet.save();
    }
    
    // Notify customer of cancellation and refund
    const customerNotification = new Notification({
      user: booking.customer._id,
      type: 'booking_cancelled',
      title: '📌 Booking Cancelled',
      message: `Your booking has been cancelled. Refund: ${refundPolicy.refundPercentage}% (${refundAmount} THB) - ${refundReason}`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id,
        payment: booking.payment?._id
      },
      channels: ['in-app', 'email'],
      priority: 'high'
    });
    await customerNotification.save();
    
    // Notify admin/staff of cancellation
    const adminNotification = new Notification({
      user: booking.cancelledBy,
      type: 'booking_cancelled',
      title: '📌 Customer Booking Cancelled',
      message: `Booking ID: ${booking._id.toString().slice(-8)} - Customer: ${booking.customer.displayName} - Refund: ${refundAmount} THB (${refundPolicy.refundPercentage}%)`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id,
        payment: booking.payment?._id
      },
      channels: ['in-app'],
      priority: 'medium'
    });
    await adminNotification.save();
    
    // Emit real-time notifications
    emitNotification(booking.customer._id.toString(), {
      type: 'booking_cancelled',
      booking: booking._id,
      refundAmount,
      refundPercentage: refundPolicy.refundPercentage
    });
    
    res.json({
      success: true,
      message: "Booking cancelled successfully",
      data: { 
        booking,
        refund: {
          amount: refundAmount,
          percentage: refundPolicy.refundPercentage,
          reason: refundReason,
          daysRemaining: refundPolicy.daysRemaining
        }
      }
    });
  } catch (error) {
    console.error('Error cancelling booking:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to cancel booking" 
    });
  }
});


// 23
router.put("/:id", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { zone: newZoneId, specialRequests, internalNotes } = req.body;

    const booking = await Booking.findById(req.params.id)
      .populate('pet', 'name type weight')
      .populate('zone', 'zoneName capacity occupied');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }

    // Only allow updates for confirmed/checked-in bookings
    if (!['confirmed', 'checked-in'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: "Can only update confirmed or checked-in bookings"
      });
    }

    const oldZoneId = booking.zone?._id?.toString();

    // Handle zone change (relocation)
    if (newZoneId && newZoneId !== oldZoneId) {
      const newZone = await PetZone.findById(newZoneId);

      if (!newZone) {
        return res.status(404).json({
          success: false,
          message: "New zone not found"
        });
      }

      // Check if new zone has available slots
      if (!newZone.hasAvailableSlots()) {
        return res.status(409).json({
          success: false,
          message: "New zone is at full capacity"
        });
      }

      // Check if pet type is compatible with new zone
      if (!newZone.petTypes.includes(booking.pet.type)) {
        return res.status(400).json({
          success: false,
          message: `Pet type ${booking.pet.type} is not compatible with ${newZone.zoneName}`
        });
      }

      // Check weight compatibility for dogs
      if (booking.pet.type === 'dog' && booking.pet.weight) {
        const targetZoneName = booking.pet.weight <= 15 ? 'Small Dog Zone' : 'Large Dog Zone';
        if (newZone.zoneName !== targetZoneName) {
          return res.status(400).json({
            success: false,
            message: `Pet weight ${booking.pet.weight}kg should be in ${targetZoneName}, not ${newZone.zoneName}`
          });
        }
      }

      // Perform zone transfer
      if (oldZoneId) {
        await decrementZoneOccupancy(oldZoneId);
      }
      await incrementZoneOccupancy(newZoneId);

      booking.zone = newZoneId;

      // Update pet's zone field
      const Pet = require('../models/Pet');
      await Pet.updateOne(
        { _id: booking.pet._id },
        { $set: { zone: newZone.zoneName } }
      );

      // Log the relocation
      console.log(`Pet ${booking.pet.name} relocated from ${booking.zone?.zoneName || 'N/A'} to ${newZone.zoneName}`);
    }

    // Update other fields
    if (specialRequests !== undefined) booking.specialRequests = specialRequests;
    if (internalNotes !== undefined) booking.internalNotes = internalNotes;

    booking.updatedAt = new Date();
    await booking.save();

    // Populate updated booking
    const updatedBooking = await Booking.findById(booking._id)
      .populate('customer', 'username displayName email')
      .populate('pet', 'name type weight')
      .populate('zone', 'zoneName dailyRate');

    res.json({
      success: true,
      message: "Booking updated successfully",
      data: { booking: updatedBooking }
    });
  } catch (error) {
    console.error('Error updating booking:', error);
    res.status(500).json({
      success: false,
      message: "Failed to update booking",
      error: error.message
    });
  }
});

// 24
router.post("/admin/fix-pet-zones", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const result = await fixPetZones();

    if (result.success) {
      res.json({
        success: true,
        message: `Successfully fixed pet zones. Updated ${result.updatedCount} pets.`,
        data: result
      });
    } else {
      res.status(500).json({
        success: false,
        message: "Failed to fix pet zones",
        error: result.error
      });
    }
  } catch (error) {
    console.error('Error running pet zone fix:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fix pet zones",
      error: error.message
    });
  }
});

// ==================== 🆕 BOOKING APPROVAL ENDPOINT ====================

// 25
router.put("/:id/approve", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { notes } = req.body;
    
    // Fetch booking with all details
    const booking = await Booking.findById(req.params.id)
      .populate('customer', 'username displayName email phone')
      .populate('pet', 'name type')
      .populate('zone', 'zoneName dailyRate');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    // ✅ CRITICAL CHECK: Booking must be paid to approve
    if (booking.paymentStatus !== 'paid') {
      return res.status(400).json({
        success: false,
        message: `Cannot approve booking. Payment status is '${booking.paymentStatus}', must be 'paid'`,
        currentStatus: booking.paymentStatus,
        requiredStatus: 'paid'
      });
    }
    
    // ✅ CRITICAL CHECK: Only certain statuses can be approved
    if (!['confirmed'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot approve booking with status '${booking.status}'. Only 'confirmed' bookings can be approved.`,
        currentStatus: booking.status
      });
    }
    
    // ✅ Update booking status to 'approved'
    const previousStatus = booking.status;
    booking.status = 'approved';
    booking.assignedStaff = req.user.userId;
    if (notes) booking.internalNotes = (booking.internalNotes || '') + `\nApproved by staff: ${notes}`;
    await booking.save();
    
    // ✅ Create notification in database
    const adminNotification = await Notification.create({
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
    
    // ✅ Send real-time Socket.IO notification to customer
    try {
      const { emitNotification: socketEmit } = require('../socketConfig');
      socketEmit(booking.customer._id, {
        _id: adminNotification._id,
        type: adminNotification.type,
        title: adminNotification.title,
        message: adminNotification.message,
        bookingId: booking._id,
        petName: booking.pet.name,
        petType: booking.pet.type,
        checkInDate: booking.checkInDate,
        checkInTime: booking.checkInTime,
        zone: booking.zone?.zoneName,
        read: false,
        createdAt: adminNotification.createdAt
      });
      console.log(`✅ Approval notification sent to customer ${booking.customer._id}`);
    } catch (socketError) {
      console.warn('⚠️ Socket.IO notification failed:', socketError.message);
      // Continue even if socket notification fails
    }
    
    // ✅ Also send notification to admin who approved
    try {
      const staffNotification = await Notification.create({
        user: req.user.userId,
        type: 'booking_confirmed',
        title: '✅ การจองได้รับการอนุมัติ',
        message: `คุณอนุมัติการจองสัตว์เลี้ยง ${booking.pet.name} ของลูกค้า ${booking.customer.displayName || booking.customer.username} แล้ว`,
        relatedData: {
          booking: booking._id,
          pet: booking.pet._id
        },
        priority: 'medium',
        channels: ['in-app']
      });
      
      const { emitNotification: socketEmitStaff } = require('../socketConfig');
      socketEmitStaff(req.user.userId, {
        type: 'booking_approved_by_me',
        title: '✅ การจองอนุมัติสำเร็จ',
        message: `การจอง ${booking.pet.name} ได้รับการอนุมัติสำเร็จแล้ว`,
        bookingId: booking._id,
        read: false
      });
    } catch (staffNotifyError) {
      console.warn('⚠️ Staff notification failed:', staffNotifyError.message);
    }
    
    // ✅ Return updated booking
    res.json({
      success: true,
      message: "Booking approved successfully! Customer notified.",
      data: {
        booking,
        notification: {
          _id: adminNotification._id,
          type: adminNotification.type,
          title: adminNotification.title,
          message: adminNotification.message
        },
        statusTransition: {
          from: previousStatus,
          to: booking.status,
          paymentStatus: booking.paymentStatus
        }
      }
    });
  } catch (error) {
    console.error('Error approving booking:', error);
    res.status(500).json({
      success: false,
      message: "Failed to approve booking",
      error: error.message
    });
  }
});


// 26
router.put("/:id/reject", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { reason } = req.body;
    
    if (!reason) {
      return res.status(400).json({
        success: false,
        message: "Reason for rejection is required"
      });
    }
    
    const booking = await Booking.findById(req.params.id)
      .populate('pet', '_id vaccineStatusInfo name')
      .populate('customer', 'username email displayName phone _id')
      .populate('payment')
      .populate('zone', 'zoneName');
    
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "Booking not found"
      });
    }
    
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({
        success: false,
        message: "Can only reject pending or confirmed bookings"
      });
    }
    
    // Full refund for admin refusal (100%)
    const refundBaseAmount = typeof booking.finalPrice === 'number'
      ? booking.finalPrice
      : (booking.payment?.amount ?? booking.totalPrice ?? 0);
    const refundAmount = refundBaseAmount;
    const refundReason = `Admin/Staff refusal: ${reason}`;
    
    // Update booking status to rejected
    booking.status = 'rejected';
    booking.rejectionReason = reason;
    booking.rejectedAt = new Date();
    booking.rejectedBy = req.user.userId;
    
    await booking.save();
    
    // Process full refund
    if (booking.payment && booking.paymentStatus === 'paid') {
      const payment = booking.payment;
      await payment.processRefundWithPolicy(
        refundAmount,
        refundReason,
        'admin_refusal',
        100,
        null,
        req.user.userId
      );
    }
    
    // Reset vaccine status when booking is rejected
    if (booking.pet && booking.additionalVaccines.length > 0) {
      const pet = booking.pet;
      
      if (!pet.vaccineStatusInfo) {
        pet.vaccineStatusInfo = {
          VA: { status: 'not-administered' },
          VB: { status: 'not-administered' },
          VC: { status: 'not-administered' },
          VD: { status: 'not-administered' },
          VE: { status: 'not-administered' },
          VF: { status: 'not-administered' },
          VG: { status: 'not-administered' }
        };
      }
      
      const vaccineCodeMap = {
        'Rabies': 'VA',
        'DHPP': 'VB',
        'DHPPV': 'VB',
        'FeLV': 'VC',
        'Calicivirus': 'VD',
        'Panleukopenia': 'VE',
        'Feline Leukemia': 'VF',
        'Additional': 'VG'
      };
      
      booking.additionalVaccines.forEach(vaccine => {
        let vaccineCode = null;
        for (const [key, code] of Object.entries(vaccineCodeMap)) {
          if (vaccine.name.includes(key)) {
            vaccineCode = code;
            break;
          }
        }
        
        if (vaccineCode && pet.vaccineStatusInfo[vaccineCode].status === 'pending') {
          pet.vaccineStatusInfo[vaccineCode].status = 'not-administered';
          pet.vaccineStatusInfo[vaccineCode].pendingSince = null;
        }
      });
      
      await pet.save();
    }
    
    // Notify customer of rejection and full refund
    const customerNotification = new Notification({
      user: booking.customer._id,
      type: 'booking_rejected',
      title: '❌ Booking Rejected',
      message: `Your booking has been rejected due to: ${reason}. Full refund (${refundAmount} THB) will be processed.`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id,
        payment: booking.payment?._id
      },
      channels: ['in-app', 'email'],
      priority: 'high'
    });
    await customerNotification.save();
    
    // Notify admin/staff of rejection
    const adminNotification = new Notification({
      user: req.user.userId,
      type: 'booking_rejected',
      title: '❌ Booking Rejected',
      message: `Booking ID: ${booking._id.toString().slice(-8)} - Customer: ${booking.customer.displayName} - Pet: ${booking.pet.name} - Full refund: ${refundAmount} THB`,
      relatedData: {
        booking: booking._id,
        pet: booking.pet._id,
        payment: booking.payment?._id
      },
      channels: ['in-app'],
      priority: 'medium'
    });
    await adminNotification.save();
    
    // Emit real-time notifications
    emitNotification(booking.customer._id.toString(), {
      type: 'booking_rejected',
      booking: booking._id,
      refundAmount: refundAmount,
      refundPercentage: 100,
      reason: reason
    });
    
    res.json({
      success: true,
      message: "Booking rejected successfully and full refund has been processed",
      data: { 
        booking,
        refund: {
          amount: refundAmount,
          percentage: 100,
          reason: refundReason
        }
      }
    });
  } catch (error) {
    console.error('Error rejecting booking:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to reject booking",
      error: error.message
    });
  }
});

module.exports = router;
