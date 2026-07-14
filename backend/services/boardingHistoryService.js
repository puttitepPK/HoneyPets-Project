const BookingHistory = require('../models/BookingHistory');
const Booking = require('../models/Booking');

const defaultTax = 0;

function generateBookingNumber(booking) {
  if (booking.bookingNumber) {
    return booking.bookingNumber;
  }
  const createdAt = booking.createdAt ? new Date(booking.createdAt) : null;
  const datePart = createdAt ? createdAt.toISOString().slice(0, 10).replace(/-/g, '') : '';
  const suffix = booking._id ? booking._id.toString().slice(-6).toUpperCase() : Math.random().toString(36).slice(-6).toUpperCase();
  return `B${datePart}${suffix}`;
}

function resolvePetAge(pet) {
  if (!pet || !pet.birthYear) {
    return null;
  }
  const year = new Date().getFullYear();
  return Math.max(year - pet.birthYear, 0);
}

function buildAddonServices(booking) {
  const services = [];
  if (Array.isArray(booking.additionalServices)) {
    booking.additionalServices.forEach(service => {
      services.push({
        serviceId: service.service || null,
        serviceName: service.name || service?.service?.name || 'Addon Service',
        price: service.price || 0,
        quantity: service.quantity || 1
      });
    });
  }
  if (Array.isArray(booking.additionalVaccines)) {
    booking.additionalVaccines.forEach(vaccine => {
      services.push({
        serviceId: vaccine.vaccineType || null,
        serviceName: vaccine.name || 'Vaccine',
        price: vaccine.price || 0,
        quantity: 1
      });
    });
  }
  return services;
}

function calculateAddonTotal(booking) {
  let total = 0;
  if (Array.isArray(booking.additionalServices)) {
    total += booking.additionalServices.reduce((sum, service) => sum + (service.price || 0), 0);
  }
  if (Array.isArray(booking.additionalVaccines)) {
    total += booking.additionalVaccines.reduce((sum, vaccine) => sum + (vaccine.price || 0), 0);
  }
  return total;
}

function calculateLateFee(booking) {
  const overtimeFee = booking.overtimeFee || 0;
  const violationFee = booking.timeViolation?.lateCheckOut?.fee || 0;
  return Math.max(overtimeFee, violationFee);
}

function buildAdditionalCharges(booking) {
  if (!Array.isArray(booking.additionalCharges)) {
    return [];
  }
  return booking.additionalCharges.map(charge => ({
    reason: charge.reason || 'Additional Charge',
    amount: charge.amount || 0,
    status: charge.status || 'pending',
    note: charge.note || null,
    createdBy: charge.createdBy?._id || charge.createdBy || null,
    createdByName: charge.createdBy?.displayName || charge.createdBy?.username || null,
    createdByRole: charge.createdByRole || charge.createdBy?.role || null,
    createdAt: charge.createdAt || null,
    paidBy: charge.paidBy?._id || charge.paidBy || null,
    paidByName: charge.paidBy?.displayName || charge.paidBy?.username || null,
    paidAt: charge.paidAt || null
  }));
}

function calculateAdditionalChargesTotal(booking) {
  if (!Array.isArray(booking.additionalCharges)) {
    return 0;
  }
  return booking.additionalCharges.reduce((sum, charge) => sum + (charge.amount || 0), 0);
}

function calculateOutstandingBalance(booking) {
  if (!Array.isArray(booking.additionalCharges)) {
    return 0;
  }
  return booking.additionalCharges.reduce((sum, charge) => {
    if (charge.status === 'pending') {
      return sum + (charge.amount || 0);
    }
    return sum;
  }, 0);
}

function mapPetStatusHistory(booking) {
  if (!booking.petStatus || !Array.isArray(booking.petStatus.history)) {
    return [];
  }
  return booking.petStatus.history.map(entry => ({
    status: entry.status || null,
    timestamp: entry.timestamp || null,
    updatedBy: entry.updatedBy || null,
    updatedByUser: entry.updatedByUser || null
  }));
}

function resolveCustomerName(customer) {
  if (!customer) {
    return null;
  }
  return customer.displayName || customer.fullName || customer.name || customer.username || customer.email || null;
}

function resolvePetBreed(pet) {
  if (!pet) {
    return null;
  }
  return pet.species || pet.breed || null;
}

function resolvePetWeight(booking) {
  if (booking.checkOutWeight) {
    return booking.checkOutWeight;
  }
  if (booking.checkInWeight) {
    return booking.checkInWeight;
  }
  return booking.pet?.weight || null;
}

function buildSpecialNotes(booking) {
  const notes = [];
  if (booking.specialRequests) {
    notes.push(booking.specialRequests.trim());
  }
  if (booking.internalNotes) {
    notes.push(booking.internalNotes.trim());
  }
  return notes.length > 0 ? notes.join(' | ') : null;
}

function buildPromotions(booking) {
  const promotions = [];
  if (booking.appliedPromotion && booking.appliedPromotion.promotionId) {
    promotions.push({
      promotionId: booking.appliedPromotion.promotionId,
      name: booking.appliedPromotion.promotionName || 'Promotion',
      amount: booking.appliedPromotion.discountAmount || 0,
      percentage: booking.appliedPromotion.discountPercentage || 0
    });
  }
  return promotions;
}

function calculatePromotionTotal(booking) {
  if (booking.appliedPromotion && booking.appliedPromotion.discountAmount) {
    return booking.appliedPromotion.discountAmount;
  }
  return 0;
}

function buildPricing(booking) {
  const nights = booking.duration || 0;
  const roomTotal = booking.basePrice || 0;
  const roomRate = nights > 0 ? roomTotal / nights : roomTotal;
  const addonTotal = calculateAddonTotal(booking);
  const lateFee = calculateLateFee(booking);
  const additionalCharges = buildAdditionalCharges(booking);
  const additionalChargesTotal = calculateAdditionalChargesTotal(booking);
  const outstandingBalance = calculateOutstandingBalance(booking);
  const promotions = buildPromotions(booking);
  const promotionTotal = calculatePromotionTotal(booking);
  const subtotal = roomTotal + addonTotal + lateFee + additionalChargesTotal;
  const totalAmount = booking.finalPrice || booking.totalPrice || subtotal;
  return {
    roomRate,
    roomTotal,
    addonServices: buildAddonServices(booking),
    addonTotal,
    lateFee,
    subtotal,
    tax: defaultTax,
    totalAmount,
    promotions,
    promotionTotal,
    additionalCharges,
    additionalChargesTotal,
    outstandingBalance
  };
}

async function createBoardingHistory(booking, options = {}) {
  if (!booking || booking.status !== 'checked-out') {
    throw new Error('Booking must be checked-out before archiving');
  }
  const pricing = buildPricing(booking);
  const visitNumber = options.visitNumber || 0;
  const isPromotionEligible = options.isPromotionEligible !== undefined ? options.isPromotionEligible : visitNumber >= 5;
  const completedAt = booking.actualCheckOutTime || booking.checkOutDate || new Date();
  const archivedAt = new Date();
  const historyData = {
    bookingId: booking._id,
    bookingNumber: generateBookingNumber(booking),
    customerId: booking.customer?._id || booking.customer,
    customerName: resolveCustomerName(booking.customer),
    customerEmail: booking.customer?.email || null,
    customerPhone: booking.customer?.phone || null,
    customerAvatar: booking.customer?.avatar || null,
    petId: booking.pet?._id || booking.pet,
    petName: booking.pet?.name || null,
    petType: booking.pet?.type || null,
    petBreed: resolvePetBreed(booking.pet),
    petAge: resolvePetAge(booking.pet),
    petWeight: resolvePetWeight(booking),
    petPhoto: booking.pet?.petImage || null,
    roomId: booking.zone?._id || booking.zone || null,
    roomNumber: booking.zone?.zoneName || null,
    roomType: booking.zone?.zoneName || null,
    checkInDate: booking.actualCheckInTime || booking.checkInDate || null,
    checkOutDate: completedAt,
    numberOfNights: booking.duration || 0,
    pricing,
    paymentStatus: booking.paymentStatus || null,
    paymentMethod: booking.payment?.method || booking.paymentMethod || null,
    paymentDate: booking.payment?.paidAt || null,
    visitNumber,
    isPromotionEligible,
    completedAt,
    archivedAt,
    specialNotes: buildSpecialNotes(booking),
    petStatusHistory: mapPetStatusHistory(booking)
  };
  return BookingHistory.create(historyData);
}

async function getPetBoardingHistory(petId, options = {}) {
  const query = { petId };
  if (options.startDate || options.endDate) {
    query.checkOutDate = {};
    if (options.startDate) {
      query.checkOutDate.$gte = new Date(options.startDate);
    }
    if (options.endDate) {
      query.checkOutDate.$lte = new Date(options.endDate);
    }
  }
  const limit = options.limit || 100;
  return BookingHistory.find(query)
    .sort({ checkOutDate: -1 })
    .limit(limit)
    .lean();
}

async function getPetBoardingStats(petId) {
  const history = await BookingHistory.find({ petId }).lean();
  const totalBookings = history.length;
  const totalNights = history.reduce((sum, record) => sum + (record.numberOfNights || 0), 0);
  const totalSpent = history.reduce((sum, record) => sum + (record.pricing?.totalAmount || 0), 0);
  const averagePrice = totalBookings > 0 ? totalSpent / totalBookings : 0;
  const lastCheckout = totalBookings > 0 ? history[0].checkOutDate : null;
  return {
    totalBookings,
    totalNights,
    totalSpent,
    averagePrice,
    lastCheckout
  };
}

async function deleteCheckedOutBooking(bookingId) {
  return Booking.findByIdAndDelete(bookingId);
}

module.exports = {
  createBoardingHistory,
  getPetBoardingHistory,
  getPetBoardingStats,
  deleteCheckedOutBooking
};
