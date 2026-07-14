const Pet = require('../models/Pet');
const Booking = require('../models/Booking');
const PetZone = require('../models/PetZone');

/**
 * Fix pet zones by updating pet.zone field based on current active bookings
 * This should be run once to fix existing data
 */
const fixPetZones = async () => {
  try {
    console.log('🔧 Starting pet zone fix...');

    // Find all pets
    const pets = await Pet.find({});
    console.log(`📊 Found ${pets.length} pets to check`);

    let updatedCount = 0;

    for (const pet of pets) {
      // Find active bookings for this pet (confirmed or checked-in)
      const activeBooking = await Booking.findOne({
        pet: pet._id,
        status: { $in: ['confirmed', 'checked-in'] }
      }).populate('zone', 'zoneName');

      if (activeBooking && activeBooking.zone) {
        // Update pet's zone field if it's different or null
        if (pet.zone !== activeBooking.zone.zoneName) {
          await Pet.updateOne(
            { _id: pet._id },
            { $set: { zone: activeBooking.zone.zoneName } }
          );
          updatedCount++;
          console.log(`✅ Updated ${pet.name}: zone set to ${activeBooking.zone.zoneName}`);
        }
      } else {
        // No active booking, clear zone if it exists
        if (pet.zone !== null) {
          await Pet.updateOne(
            { _id: pet._id },
            { $set: { zone: null } }
          );
          updatedCount++;
          console.log(`🧹 Cleared zone for ${pet.name} (no active booking)`);
        }
      }
    }

    console.log(`🎉 Pet zone fix completed! Updated ${updatedCount} pets`);
    return { success: true, updatedCount };

  } catch (error) {
    console.error('❌ Error fixing pet zones:', error);
    return { success: false, error: error.message };
  }
};

module.exports = { fixPetZones };