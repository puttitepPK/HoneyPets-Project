const PetZone = require('../models/PetZone');
const Booking = require('../models/Booking');

const incrementZoneOccupancy = async (zoneId) => {
  const zone = await PetZone.findById(zoneId);

  if (!zone) {
    throw new Error('Zone not found');
  }

  if (!zone.hasAvailableSlots()) {
    throw new Error('Zone is at full capacity');
  }

  zone.occupied += 1;
  await zone.save();
  return zone;
};

const decrementZoneOccupancy = async (zoneId) => {
  const zone = await PetZone.findById(zoneId);

  if (!zone) {
    throw new Error('Zone not found');
  }

  if (zone.occupied > 0) {
    zone.occupied -= 1;
    await zone.save();
  }

  return zone;
};

const findAvailableZone = async (petType, checkInDate, checkOutDate, petWeight = null) => {
  const start = new Date(checkInDate);
  const end = new Date(checkOutDate);

  // Determine target zone based on pet type and weight
  let targetZoneName = null;
  if (petType === 'cat') {
    targetZoneName = 'Cat Zone';
  } else if (petType === 'dog') {
    if (petWeight !== null) {
      targetZoneName = petWeight <= 15 ? 'Small Dog Zone' : 'Large Dog Zone'; //→ ถ้าน้ำหนัก ≤ 15 กิโลกรัม จะจัดไปที่ "Small Dog Zone"
    } else {                                                                  //→ ถ้ามากกว่า 15 กิโลกรัม จะจัดไปที่ "Large Dog Zone"
      // Fallback: if no weight provided, prefer Small Dog Zone first        
      targetZoneName = 'Small Dog Zone';
    }
  }

  // First, try to find the specific target zone
  if (targetZoneName) {
    const targetZone = await PetZone.findOne({
      zoneName: targetZoneName,
      isActive: true,
      maintenanceMode: false
    });

    if (targetZone) {
      const overlappingBookings = await Booking.countDocuments({
        zone: targetZone._id,
        status: { $in: ['confirmed', 'checked-in'] },
        $or: [
          {
            checkInDate: { $lte: end },
            checkOutDate: { $gte: start }
          }
        ]
      });

      const availableSlots = targetZone.capacity - overlappingBookings;

      if (availableSlots > 0) {
        return targetZone;
      }
    }
  }

  // Fallback: find any available zone for the pet type
  const zones = await PetZone.find({
    isActive: true,
    maintenanceMode: false,
    petTypes: petType
  }).sort({ occupied: 1 });

  for (const zone of zones) {
    const overlappingBookings = await Booking.countDocuments({
      zone: zone._id,
      status: { $in: ['confirmed', 'checked-in'] },
      $or: [
        {
          checkInDate: { $lte: end },
          checkOutDate: { $gte: start }
        }
      ]
    });

    const availableSlots = zone.capacity - overlappingBookings;

    if (availableSlots > 0) {
      return zone;
    }
  }

  return null;
};

module.exports = {
  incrementZoneOccupancy,
  decrementZoneOccupancy,
  findAvailableZone
};
