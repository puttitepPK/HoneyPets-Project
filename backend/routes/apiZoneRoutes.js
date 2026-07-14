const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRole } = require("../middleware/authMiddleware");
const PetZone = require('../models/PetZone');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');
const { decrementZoneOccupancy } = require('../utils/zoneManagement');

// 1
router.get("/", async (req, res) => {
  try {
    const zones = await PetZone.find({ isActive: true })
      .sort({ zoneName: 1 })
      .select('-createdBy');
    
    // Add availability status to each zone (calculated based on actual current occupancy)
    const zonesWithStatus = await Promise.all(zones.map(async (zone) => {
      // Only count bookings that are actually 'checked-in' (pets currently there)
      const currentOccupancy = await Booking.countDocuments({
        zone: zone._id,
        status: 'checked-in'
      });
      
      return {
        ...zone.toObject(),
        occupied: currentOccupancy, // Real-time occupancy
        availableSlots: Math.max(0, zone.capacity - currentOccupancy),
        occupancyRate: Math.round((currentOccupancy / zone.capacity) * 100),
        isAvailable: currentOccupancy < zone.capacity
      };
    }));
    
    res.json({
      success: true,
      message: "Zones retrieved successfully",
      data: {
        zones: zonesWithStatus,
        total: zonesWithStatus.length
      }
    });
  } catch (error) {
    console.error('Error fetching zones:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch zones"
    });
  }
});

// 2
router.get("/available", async (req, res) => {
  try {
    const zones = await PetZone.find({
      isActive: true,
      maintenanceMode: false
    }).sort({ zoneName: 1 });
    
    const availableZones = await Promise.all(zones.map(async (zone) => {
      // Only count bookings that are actually 'checked-in' (pets currently there)
      const currentOccupancy = await Booking.countDocuments({
        zone: zone._id,
        status: 'checked-in'
      });
      
      const availableSlots = Math.max(0, zone.capacity - currentOccupancy);
      
      return {
        _id: zone._id,
        zoneName: zone.zoneName,
        capacity: zone.capacity,
        occupied: currentOccupancy,
        availableSlots: availableSlots,
        occupancyRate: Math.round((currentOccupancy / zone.capacity) * 100),
        dailyRate: zone.dailyRate,
        petTypes: zone.petTypes,
        isAvailable: availableSlots > 0
      };
    }));
    
    res.json({
      success: true,
      message: "Available zones retrieved successfully",
      data: {
        zones: availableZones,
        total: availableZones.length
      }
    });
  } catch (error) {
    console.error('Error fetching available zones:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch available zones"
    });
  }
});

// 3
router.get("/stats", async (req, res) => {
  try {
    const zones = await PetZone.find({ isActive: true });
    
    let totalCapacity = 0;
    let totalZones = 0;
    let totalOccupied = 0;
    
    for (const zone of zones) {
      totalCapacity += zone.capacity;
      totalZones += 1;
      
      // Count only 'checked-in' bookings for current occupancy
      const currentOccupancy = await Booking.countDocuments({
        zone: zone._id,
        status: 'checked-in'
      });
      totalOccupied += currentOccupancy;
    }
    
    const stats = {
      totalCapacity,
      totalOccupied,
      totalZones,
      availableSlots: Math.max(0, totalCapacity - totalOccupied),
      averageOccupancy: totalCapacity > 0 ? Math.round((totalOccupied / totalCapacity) * 100) : 0
    };
    
    res.json({
      success: true,
      message: "Zone statistics retrieved successfully",
      data: stats
    });
  } catch (error) {
    console.error('Error fetching zone stats:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch zone statistics"
    });
  }
});

// 4
router.get("/availability", authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate, petType } = req.query;

    if (!startDate || !endDate || !petType) {
      return res.status(400).json({
        success: false,
        message: "Missing required parameters: startDate, endDate, petType"
      });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid date range"
      });
    }

    if (start > end) {
      return res.status(400).json({
        success: false,
        message: "startDate must be before endDate"
      });
    }

    const zones = await PetZone.find({
      isActive: true,
      petTypes: petType,
      maintenanceMode: false
    }).sort({ zoneName: 1 });

    if (!zones.length) {
      return res.json({
        success: true,
        message: "No zones found for the specified pet type",
        data: { zones: [], dateRange: { startDate, endDate } }
      });
    }

    const zonesWithAvailability = await Promise.all(
      zones.map(async (zone) => {
        const availabilityMap = {};

        for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
          const dateStr = d.toISOString().split("T")[0];

          const bookingsOnDate = await Booking.countDocuments({
            zone: zone._id,
            status: { $in: ["confirmed", "checked-in"] },
            checkInDate: { $lte: new Date(`${dateStr}T23:59:59Z`) },
            checkOutDate: { $gte: new Date(`${dateStr}T00:00:00Z`) } // Include check-out date as occupied
          });

          const availableSlots = Math.max(0, zone.capacity - bookingsOnDate);

          availabilityMap[dateStr] = {
            available: availableSlots,
            occupied: bookingsOnDate,
            capacity: zone.capacity,
            isAvailable: availableSlots > 0
          };
        }

        return {
          _id: zone._id,
          zoneName: zone.zoneName,
          capacity: zone.capacity,
          dailyRate: zone.dailyRate,
          petTypes: zone.petTypes,
          availabilityMap
        };
      })
    );

    res.json({
      success: true,
      message: "Availability retrieved successfully",
      data: {
        zones: zonesWithAvailability,
        dateRange: { startDate, endDate }
      }
    });
  } catch (error) {
    console.error("Error fetching availability:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch availability",
      error: error.message
    });
  }
});

// 5
router.get("/:id", async (req, res) => {
  try {
    const zone = await PetZone.findById(req.params.id)
      .populate('bookings', 'checkInDate checkOutDate pet status');
    
    if (!zone) {
      return res.status(404).json({
        success: false,
        message: "Zone not found"
      });
    }
    
    // Calculate current occupancy based on 'checked-in' bookings only
    const currentOccupancy = await Booking.countDocuments({
      zone: zone._id,
      status: 'checked-in'
    });
    
    res.json({
      success: true,
      data: {
        ...zone.toObject(),
        occupied: currentOccupancy,
        availableSlots: Math.max(0, zone.capacity - currentOccupancy),
        occupancyRate: Math.round((currentOccupancy / zone.capacity) * 100)
      }
    });
  } catch (error) {
    console.error('Error fetching zone:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch zone"
    });
  }
});

// 6
router.post("/", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { zoneName, capacity, description, amenities, petTypes, dailyRate } = req.body;
    
    // Validation
    if (!zoneName || !capacity || !petTypes) {
      return res.status(400).json({
        success: false,
        message: "Missing required fields: zoneName, capacity, petTypes"
      });
    }
    
    // Check if zone already exists
    const existingZone = await PetZone.findOne({ zoneName });
    if (existingZone) {
      return res.status(409).json({
        success: false,
        message: "Zone already exists"
      });
    }
    
    const zone = new PetZone({
      zoneName,
      capacity,
      description,
      amenities: amenities || [],
      petTypes: Array.isArray(petTypes) ? petTypes : [petTypes],
      dailyRate: dailyRate || 300,
      createdBy: req.user.userId
    });
    
    await zone.save();
    
    res.status(201).json({
      success: true,
      message: "Zone created successfully",
      data: { zone }
    });
  } catch (error) {
    console.error('Error creating zone:', error);
    res.status(500).json({
      success: false,
      message: "Failed to create zone",
      error: error.message
    });
  }
});

// 7
router.put("/:id", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { capacity, description, amenities, isActive, maintenanceMode, dailyRate, maxPetWeight, minPetWeight } = req.body;

    const zone = await PetZone.findById(req.params.id);
    if (!zone) {
      return res.status(404).json({
        success: false,
        message: "Zone not found"
      });
    }

    // Only allow updating certain fields
    if (capacity !== undefined) zone.capacity = capacity;
    if (description !== undefined) zone.description = description;
    if (amenities) zone.amenities = amenities;
    if (isActive !== undefined) zone.isActive = isActive;
    if (maintenanceMode !== undefined) zone.maintenanceMode = maintenanceMode;
    if (dailyRate !== undefined) zone.dailyRate = dailyRate;
    if (maxPetWeight !== undefined) zone.maxPetWeight = maxPetWeight;
    if (minPetWeight !== undefined) zone.minPetWeight = minPetWeight;

    await zone.save();
    
    // Notify if zone goes into maintenance
    if (maintenanceMode) {
      const pendingBookings = await Booking.findByZone(zone._id);
      for (const booking of pendingBookings) {
        await decrementZoneOccupancy(zone._id);
        await Notification.create({
          user: booking.customer,
          type: 'zone_maintenance',
          title: `${zone.zoneName} Maintenance`,
          message: `${zone.zoneName} is under maintenance. Your booking status will be updated.`,
          relatedData: { zone: zone._id }
        });
      }
    }
    
    res.json({
      success: true,
      message: "Zone updated successfully",
      data: { zone }
    });
  } catch (error) {
    console.error('Error updating zone:', error);
    res.status(500).json({
      success: false,
      message: "Failed to update zone"
    });
  }
});

// 8
router.put("/:id/capacity", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { newCapacity } = req.body;
    
    if (!newCapacity || newCapacity < 1) {
      return res.status(400).json({
        success: false,
        message: "Invalid capacity value"
      });
    }
    
    const zone = await PetZone.findById(req.params.id);
    if (!zone) {
      return res.status(404).json({
        success: false,
        message: "Zone not found"
      });
    }
    
    const oldCapacity = zone.capacity;
    zone.capacity = newCapacity;
    await zone.save();
    
    res.json({
      success: true,
      message: "Capacity updated successfully",
      data: {
        zone,
        oldCapacity,
        newCapacity,
        availableSlots: zone.getAvailableSlots()
      }
    });
  } catch (error) {
    console.error('Error updating capacity:', error);
    res.status(500).json({
      success: false,
      message: "Failed to update capacity"
    });
  }
});

// 9
router.get("/:id/occupancy", async (req, res) => {
  try {
    const zone = await PetZone.findById(req.params.id);
    if (!zone) {
      return res.status(404).json({
        success: false,
        message: "Zone not found"
      });
    }
    
    // Get only currently checked-in bookings (actual pets in the zone)
    const currentBookings = await Booking.find({
      zone: zone._id,
      status: 'checked-in'
    })
      .populate('pet', 'name type weight')
      .populate('customer', 'displayName email');
    
    const currentOccupancy = currentBookings.length;
    
    res.json({
      success: true,
      data: {
        zone: {
          _id: zone._id,
          zoneName: zone.zoneName,
          capacity: zone.capacity,
          occupied: currentOccupancy,
          availableSlots: Math.max(0, zone.capacity - currentOccupancy),
          occupancyRate: Math.round((currentOccupancy / zone.capacity) * 100)
        },
        currentPets: currentBookings.map(booking => ({
          bookingId: booking._id,
          petName: booking.pet.name,
          petType: booking.pet.type,
          petWeight: booking.pet.weight,
          customerName: booking.customer.displayName,
          checkInDate: booking.checkInDate,
          checkOutDate: booking.checkOutDate
        }))
      }
    });
  } catch (error) {
    console.error('Error fetching occupancy:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch occupancy"
    });
  }
});

// 10
router.delete("/:id", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const zone = await PetZone.findByIdAndDelete(req.params.id);
    
    if (!zone) {
      return res.status(404).json({
        success: false,
        message: "Zone not found"
      });
    }
    
    res.json({
      success: true,
      message: "Zone deleted successfully",
      data: { zone }
    });
  } catch (error) {
    console.error('Error deleting zone:', error);
    res.status(500).json({
      success: false,
      message: "Failed to delete zone"
    });
  }
});




module.exports = router;
