const express = require("express");
const router = express.Router();
const Pet = require("../models/Pet");
const User = require("../models/User");
const VaccineType = require("../models/VaccineType");
const Notification = require("../models/Notification");
const Booking = require("../models/Booking");
const {
  authenticateToken,
  authorizeRole,
} = require("../middleware/authMiddleware");
const { emitPetUpdate, emitNotification, emitToUsers } = require("../socketConfig");

// ==================== VACCINE TYPE ROUTES ====================
// 1
router.get("/vaccine-types", authenticateToken, async (req, res) => {
  try {
    let types = await VaccineType.find({ isActive: true }).sort({
      createdAt: 1,
    });

    if (types.length === 0) {
      types = await VaccineType.find({}).sort({ createdAt: 1 });
    }

    if (types.length === 0) {
      const defaults = [
        {
          name: "Rabies",
          description: "Core vaccine for rabies prevention",
          species: "all",
          isActive: true,
        },
        {
          name: "Distemper",
          description: "Core vaccine for canine distemper",
          species: "dog",
          isActive: true,
        },
        {
          name: "Parvovirus",
          description: "Core vaccine for canine parvovirus",
          species: "dog",
          isActive: true,
        },
        {
          name: "Feline Panleukopenia",
          description: "Core vaccine for cat distemper",
          species: "cat",
          isActive: true,
        },
        {
          name: "Feline Calicivirus",
          description: "Core vaccine for respiratory disease",
          species: "cat",
          isActive: true,
        },
      ];

      await Promise.all(
        defaults.map((data) =>
          VaccineType.updateOne(
            { name: data.name },
            { $setOnInsert: data },
            { upsert: true }
          )
        )
      );

      types = await VaccineType.find({}).sort({ createdAt: 1 });
    }

    res.json({
      success: true,
      data: { vaccineTypes: types },
    });
  } catch (error) {
    console.error("Error fetching vaccine types:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// 2
router.post(
  "/vaccine-types",
  authenticateToken,
  authorizeRole("admin"),
  async (req, res) => {
    try {
      const { name, description, species } = req.body;

      if (!name || !name.trim()) {
        return res.status(400).json({
          success: false,
          message: "Vaccine name is required",
        });
      }

      const existing = await VaccineType.findOne({ name: name.trim() });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: "Vaccine type already exists",
        });
      }

      const vaccineType = await VaccineType.create({
        name: name.trim(),
        description: description?.trim() || "",
        species: species || "all",
      });

      emitPetUpdate("vaccine-type-created", { vaccineType });

      res.status(201).json({
        success: true,
        data: { vaccineType },
      });
    } catch (error) {
      console.error("Error creating vaccine type:", error);
      res.status(500).json({
        success: false,
        message: "Server error",
      });
    }
  }
);

// ==================== GET ALL PETS (with Filters) ====================
// 3
router.get("/", authenticateToken, async (req, res) => {
  try {
    const { status, type, search } = req.query;

    let query = {};

    if (status && status !== "all") {
      query.status = status;
    }

    if (type && type !== "all") {
      query.type = type;
    }

    if (req.user.role === "user") {
      query.owner = req.user.userId;
      query.isActive = true;
    }

    const pets = await Pet.find(query)
      .populate("owner", "username displayName email")
      .populate("vaccines.vaccineType")
      .sort({ createdAt: -1 });

    let filteredPets = pets;
    if (search) {
      const searchLower = search.toLowerCase();
      filteredPets = pets.filter(
        (pet) =>
          pet.name.toLowerCase().includes(searchLower) ||
          (pet.owner?.displayName &&
            pet.owner.displayName.toLowerCase().includes(searchLower)) ||
          (pet.owner?.username &&
            pet.owner.username.toLowerCase().includes(searchLower))
      );
    }

    let archivedPets = [];
    if (req.user.role === "user") {
      archivedPets = await Pet.find({ owner: req.user.userId, isActive: false })
        .select("name type archivedAt")
        .sort({ archivedAt: -1 });
    }

    res.json({
      success: true,
      data: {
        pets: filteredPets,
        count: filteredPets.length,
        archivedPets,
        archivedCount: archivedPets.length,
      },
    });
  } catch (error) {
    console.error("Error fetching pets:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// 4
router.get(
  "/checked-in",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const bookings = await Booking.find({ status: "checked-in" })
        .populate({
          path: "pet",
          select: "name type species petImage owner",
          populate: { path: "owner", select: "displayName username phone email" },
        })
        .populate({
          path: "customer",
          select: "displayName username phone email",
        })
        .populate({
          path: "zone",
          select: "zoneName capacity",
        })
        .sort({ "petStatus.lastUpdated": -1, checkInDate: 1 });

      const mapped = bookings.map((booking) => ({
        _id: booking._id,
        pet: booking.pet,
        customer: booking.customer,
        zone: booking.zone,
        checkInDate: booking.checkInDate,
        checkInTime: booking.checkInTime,
        petStatus: booking.petStatus,
        status: booking.status,
        lastUpdated: booking.petStatus?.lastUpdated,
        updatedAt: booking.updatedAt,
      }));

      res.json({
        success: true,
        data: {
          bookings: mapped,
          total: mapped.length,
        },
      });
    } catch (error) {
      console.error("Error fetching checked-in pets:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch checked-in pets",
      });
    }
  }
);

// ==================== GET PET STATISTICS ====================
// 5
router.get("/stats", authenticateToken, async (req, res) => {
  try {
    // Only admin or staff can access
    if (req.user.role !== "admin" && req.user.role !== "staff") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin or Staff only.",
      });
    }

    const [total, pending, approved, rejected, dogs, cats] = await Promise.all([
      Pet.countDocuments(),
      Pet.countDocuments({ status: "pending" }),
      Pet.countDocuments({ status: "approved" }),
      Pet.countDocuments({ status: "rejected" }),
      Pet.countDocuments({ type: "dog" }),
      Pet.countDocuments({ type: "cat" }),
    ]);

    res.json({
      success: true,
      data: {
        total,
        pending,
        approved,
        rejected,
        dogs,
        cats,
      },
    });
  } catch (error) {
    console.error("Error fetching stats:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});
// ==================== GET ALL PENDING PETS (Admin and Staff) ====================
// 6
router.get("/pending", authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== "admin" && req.user.role !== "staff") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin or Staff only.",
      });
    }

    const pets = await Pet.find({ status: "pending" })
      .populate("owner", "username displayName email")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { pets },
    });
  } catch (error) {
    console.error("Error fetching pending pets:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== GET USER'S PETS ====================
// 7
router.get("/user/:userId", authenticateToken, async (req, res) => {
  try {
    const { userId } = req.params;

    if (req.user.role === "user" && req.user.userId !== userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Can only view your own pets.",
      });
    }

    const pets = await Pet.find({ owner: userId })
      .populate("owner", "username displayName email")
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: { pets },
    });
  } catch (error) {
    console.error("Error fetching user pets:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== GET SINGLE PET ====================
// 8
router.get("/:id", authenticateToken, async (req, res) => {
  try {
    const pet = await Pet.findById(req.params.id).populate(
      "owner",
      "username displayName email"
    );

    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    if (
      req.user.role === "user" &&
      pet.owner._id.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    res.json({
      success: true,
      data: { pet },
    });
  } catch (error) {
    console.error("Error fetching pet:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== CREATE PET ====================
// 9
router.post("/", authenticateToken, async (req, res) => {
  try {
    const petData = {
      ...req.body,
      owner: req.user.userId,
      status: "pending", // เริ่มต้นเป็น pending รอ admin อนุมัติ
    };

    const pet = new Pet(petData);
    await pet.save();

    const owner = await User.findById(req.user.userId).select("displayName username email");

    try {
      const adminStaffUsers = await User.findActiveStaff();
      const adminStaffIds = adminStaffUsers.map(u => u._id);

      if (adminStaffIds.length > 0) {
        const notificationTitle = "🐾 คำขอเพิ่มสัตว์เลี้ยงใหม่";
        const notificationMessage = `${owner?.displayName || owner?.username} ได้ส่งคำขอเพิ่มสัตว์เลี้ยง "${pet.name}" (${pet.type})\n\nกรุณาตรวจสอบและอนุมัติหรือปฏิเสธคำขอ`;

        const notifications = await Notification.insertMany(
          adminStaffIds.map(userId => ({
            user: userId,
            type: "pet_pending_approval",
            title: notificationTitle,
            message: notificationMessage,
            relatedData: {
              pet: pet._id,
            },
            channels: ["in-app"],
            priority: "high",
            actionUrl: `/admin/pets/${pet._id}`,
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
            petId: pet._id,
            petName: pet.name,
            ownerName: owner?.displayName || owner?.username,
          });
        });

        console.log(`✅ Pet submission notifications sent to ${adminStaffIds.length} staff members`);
      }
    } catch (notificationError) {
      console.error("Error creating notification for admin/staff:", notificationError);
    }

    res.status(201).json({
      success: true,
      message: "Pet created successfully. Waiting for admin approval.",
      data: { pet },
    });
  } catch (error) {
    console.error("Error creating pet:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: Object.values(error.errors).map((err) => err.message),
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== REJECT PET (Admin Only) ====================
// 10
router.put("/:id/reject", authenticateToken, async (req, res) => {
  try {
    // Check if user is admin or staff
    if (req.user.role !== "admin" && req.user.role !== "staff") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin or Staff only.",
      });
    }

    const { reason } = req.body;

    if (!reason) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required",
      });
    }

    const pet = await Pet.findById(req.params.id);

    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    // Update status to rejected
    pet.status = "rejected";
    pet.rejectedAt = new Date();
    pet.rejectedBy = req.user.userId;
    pet.rejectionReason = reason;

    // 🆕 Save to rejection history for tracking
    pet.rejectionHistory.push({
      rejectedAt: new Date(),
      rejectedBy: req.user.userId,
      rejectionReason: reason,
    });

    await pet.save();

    // Send notification to owner
    try {
      const Notification = require("../models/Notification");
      await Notification.create({
        user: pet.owner,
        type: "pet_approval_rejected",
        title: "🐾 ปฏิเสธคำขอเพิ่มสัตว์เลี้ยง",
        message: `คำขอเพิ่มสัตว์เลี้ยง "${pet.name}" ถูกปฏิเสธ\n\nเหตุผล: ${reason}\n\nกรุณาแก้ไขข้อมูลและส่งคำขอใหม่อีกครั้ง`,
        relatedData: {
          pet: pet._id,
        },
        channels: ["in-app"],
        priority: "high",
        actionUrl: `/your-pets`,
      });
    } catch (notificationError) {
      console.error("Error creating notification:", notificationError);
      // Don't fail the rejection if notification fails
    }

    res.json({
      success: true,
      message: "Pet rejected successfully",
      data: { pet },
    });
  } catch (error) {
    console.error("Error rejecting pet:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== APPROVE PET (Admin with Vaccination, Boarding, Zone) ====================

// ==================== APPROVE PET (Admin/Staff) - UPDATED ====================
/**
 * 🔥 UPDATED: Removed boarding dates and zone assignment from approval process
 * User will book dates separately after pet is approved
 */
// ==================== APPROVE PET (Admin/Staff) - UPDATED ====================
/**
 * 🔥 UPDATED: Removed boarding dates and zone assignment from approval process
 * User will book dates separately after pet is approved
 */
// ==================== APPROVE PET (Admin/Staff) - UPDATED ====================
// 11
router.put("/:id/approve", authenticateToken, async (req, res) => {
  try {
    // Check if user is admin or staff
    if (req.user.role !== "admin" && req.user.role !== "staff") {
      return res.status(403).json({
        success: false,
        message: "Access denied. Admin or Staff only.",
      });
    }

    const { status, adminVaccineInfo, wantVaccinateAtShop } = req.body;

    // Validate required fields
    if (!status) {
      return res.status(400).json({
        success: false,
        message: "Missing required field: status",
      });
    }

    // Validate status value
    const validStatuses = ["approved", "approved_with_vaccine_required"];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status. Must be one of: approved, approved_with_vaccine_required",
      });
    }

    // Validate vaccine info only if status is 'approved' (fully vaccinated)
    if (status === "approved") {
      if (!adminVaccineInfo || !adminVaccineInfo.status || !adminVaccineInfo.types) {
        return res.status(400).json({
          success: false,
          message: "Invalid vaccination information for fully vaccinated approval. adminVaccineInfo with status and types is required.",
        });
      }
    }

    const pet = await Pet.findById(req.params.id);

    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    // Only pending pets can be approved
    if (pet.status !== "pending") {
      return res.status(403).json({
        success: false,
        message: "Only pending pets can be approved.",
      });
    }

    // Determine approval status
    const approvalStatus = status;
    
    let normalizedTypes = {};
    let confirmedVaccines = {};
    
    // Process vaccine info only if status is 'approved' (fully vaccinated)
    if (approvalStatus === "approved" && adminVaccineInfo) {
      const allVaccineCodes = ["VA", "VB", "VC", "VD", "VE", "VF", "VG"];
      
      // Normalize types object - ensure all vaccine codes are present as booleans
      allVaccineCodes.forEach(code => {
        const value = adminVaccineInfo.types[code];
        // Convert to boolean, handling string values too
        normalizedTypes[code] = value === true || value === "true";
      });
      
      // Build confirmed vaccines - any vaccine checked (true) is automatically confirmed
      allVaccineCodes.forEach(code => {
        confirmedVaccines[code] = normalizedTypes[code] === true;
      });

      console.log("📋 VACCINE DEBUG INFO:");
      console.log("Received types:", adminVaccineInfo.types);
      console.log("Normalized types:", normalizedTypes);
      console.log("Confirmed vaccines:", confirmedVaccines);
    }

    // 🔥 UPDATE: Only update approval information
    // Remove: boardingStartDate, boardingEndDate, boardingDays, zone
    // User will book these separately after approval
    pet.status = approvalStatus;
    pet.approvedAt = new Date();
    pet.approvedBy = req.user.userId;
    pet.wantVaccinateAtShop = wantVaccinateAtShop || false;
    
    // Only set vaccine info if status is 'approved' (fully vaccinated)
    if (approvalStatus === "approved" && adminVaccineInfo) {
      pet.adminVaccineInfo.status = adminVaccineInfo.status;
      pet.adminVaccineInfo.date = adminVaccineInfo.date;
      pet.adminVaccineInfo.types = normalizedTypes;
      pet.adminVaccineInfo.confirmedVaccines = confirmedVaccines;
      pet.adminVaccineInfo.filledBy = req.user.userId;
      pet.adminVaccineInfo.filledAt = new Date();
    } else if (approvalStatus === "approved_with_vaccine_required") {
      // For vaccine-required pets, set status to pending
      pet.adminVaccineInfo.status = "pending";
    }

    await pet.save();

    // Send notification to owner
    try {
      const Notification = require("../models/Notification");
      
      let notificationMessage = "";
      if (approvalStatus === "approved") {
        notificationMessage = `คำขอเพิ่มสัตว์เลี้ยง "${pet.name}" ได้รับการอนุมัติแล้ว!\n\n✅ สถานะวัคซีน: ${pet.adminVaccineInfo.status === "OK" ? "ได้รับการยืนยัน" : "รอการฉีด"}\n\nคุณสามารถจองการฝากได้ทันที!`;
      } else {
        notificationMessage = `คำขอเพิ่มสัตว์เลี้ยง "${pet.name}" ได้รับการอนุมัติแล้ว!\n\n💉 สัตว์เลี้ยงของคุณต้องฉีดวัคซีนที่ร้านก่อนการฝาก\n\nคุณสามารถจองการฝากได้ทันที (บริการวัคซีนจะรวมอยู่ในการจอง)`;
      }

      await Notification.create({
        user: pet.owner,
        type: "pet_approval_approved",
        title: "🎉 อนุมัติคำขอเพิ่มสัตว์เลี้ยง",
        message: notificationMessage,
        relatedData: {
          pet: pet._id,
          status: approvalStatus,
        },
        channels: ["in-app"],
        priority: "high",
        actionUrl: `/your-pets/${pet._id}`,
      });
    } catch (notificationError) {
      console.error("Error creating notification:", notificationError);
      // Don't fail the approval if notification fails
    }

    res.json({
      success: true,
      message: "Pet approved successfully. User can now book boarding dates.",
      data: { pet },
    });
  } catch (error) {
    console.error("Error approving pet:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== RESUBMIT REJECTED PET (User/Owner) ====================
// 12
router.put("/:id/resubmit", authenticateToken, async (req, res) => {
  try {
    const pet = await Pet.findById(req.params.id);

    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    // Only owner can resubmit their pet
    if (pet.owner.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Only pet owner can resubmit.",
      });
    }

    // Only rejected pets can be resubmitted
    if (pet.status !== "rejected") {
      return res.status(403).json({
        success: false,
        message: "Only rejected pets can be resubmitted.",
      });
    }

    // 🆕 Track resubmission
    const resubmitTime = new Date();
    pet.resubmissionCount += 1;
    pet.lastResubmittedAt = resubmitTime;

    // Mark the last rejection as resubmitted
    if (pet.rejectionHistory.length > 0) {
      pet.rejectionHistory[pet.rejectionHistory.length - 1].resubmittedAt =
        resubmitTime;
    }

    // Reset status to pending for re-review
    pet.status = "pending";
    pet.rejectedAt = null;
    pet.rejectedBy = null;
    pet.rejectionReason = null;

    await pet.save();

    res.json({
      success: true,
      message: "Pet resubmitted successfully. Waiting for admin approval.",
      data: { pet },
    });
  } catch (error) {
    console.error("Error resubmitting pet:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== UPDATE PET VACCINES (Admin/Staff) ====================
// 13
router.put(
  "/:id/vaccines",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const pet = await Pet.findById(req.params.id);

      if (!pet) {
        return res.status(404).json({
          success: false,
          message: "Pet not found",
        });
      }

      const { updates } = req.body;

      if (!Array.isArray(updates) || updates.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Updates array is required",
        });
      }

      const vaccineTypeIds = updates.map((update) => update.vaccineTypeId);
      const vaccineTypes = await VaccineType.find({
        _id: { $in: vaccineTypeIds },
      });

      if (vaccineTypes.length !== updates.length) {
        return res.status(400).json({
          success: false,
          message: "Invalid vaccine type provided",
        });
      }

      updates.forEach((update) => {
        const typeId = update.vaccineTypeId;
        let record = pet.vaccines.find(
          (v) => v.vaccineType.toString() === typeId
        );

        if (!record) {
          record = {
            vaccineType: typeId,
            vaccineName:
              vaccineTypes.find((vt) => vt._id.toString() === typeId)?.name ||
              "Unknown",
            administered: false,
            pending: false,
          };
          pet.vaccines.push(record);
          record = pet.vaccines[pet.vaccines.length - 1];
        }

        if (record.administered && update.administered === false) {
          throw new Error(
            "Administered vaccines cannot be reverted to not administered"
          );
        }

        if (update.administered === true) {
          if (!update.administeredDate) {
            throw new Error(
              "administeredDate is required when marking administered"
            );
          }
          record.administered = true;
          record.pending = false;
          record.administeredDate = new Date(update.administeredDate);
        } else if (
          typeof update.pending === "boolean" &&
          !record.administered
        ) {
          record.pending = update.pending;
        }

        if (update.scheduledDate) {
          record.scheduledDate = new Date(update.scheduledDate);
        }

        if (typeof update.notes === "string") {
          record.notes = update.notes;
        }
      });

      await pet.save();

      const updatedPet = await Pet.findById(req.params.id)
        .populate("owner", "username displayName email")
        .populate("vaccines.vaccineType");

      const ownerId =
        updatedPet.owner?._id?.toString() ||
        updatedPet.owner?.toString() ||
        updatedPet.owner;

      emitPetUpdate(
        "pet-vaccines-updated",
        {
          petId: updatedPet._id,
          ownerId,
          pet: updatedPet,
        },
        ownerId
      );

      res.json({
        success: true,
        data: { pet: updatedPet },
      });
    } catch (error) {
      console.error("Error updating pet vaccines:", error);
      const message =
        error.message ===
        "Administered vaccines cannot be reverted to not administered"
          ? error.message
          : error.message ===
            "administeredDate is required when marking administered"
          ? error.message
          : "Server error";
      res.status(400).json({
        success: false,
        message,
      });
    }
  }
);

// ==================== UPDATE PET ====================
// 14
router.put("/:id", authenticateToken, async (req, res) => {
  try {
    const pet = await Pet.findById(req.params.id);

    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    // ตรวจสอบสิทธิ์: เจ้าของหรือ Admin เท่านั้น
    if (req.user.role === "user" && pet.owner.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    // ห้ามแก้ status ถ้าไม่ใช่ admin หรือ staff
    if (req.user.role !== "admin" && req.user.role !== "staff") {
      delete req.body.status;
      delete req.body.approvedAt;
      delete req.body.approvedBy;
      delete req.body.rejectedAt;
      delete req.body.rejectedBy;
      delete req.body.rejectionReason;
    }

    // Update fields
    Object.keys(req.body).forEach((key) => {
      pet[key] = req.body[key];
    });

    await pet.save();

    const updatedPet = await Pet.findById(pet._id)
      .populate("owner", "username displayName email")
      .populate("vaccines.vaccineType");

    const ownerId =
      updatedPet.owner?._id?.toString() ||
      updatedPet.owner?.toString() ||
      updatedPet.owner;

    emitPetUpdate(
      "pet-updated",
      {
        petId: updatedPet._id,
        ownerId,
        pet: updatedPet,
      },
      ownerId
    );

    res.json({
      success: true,
      message: "Pet updated successfully",
      data: { pet: updatedPet },
    });
  } catch (error) {
    console.error("Error updating pet:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== DELETE PET ====================
// 15
router.delete("/:id", authenticateToken, async (req, res) => {
  try {
    const pet = await Pet.findById(req.params.id);

    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    // ตรวจสอบสิทธิ์: เจ้าของหรือ Admin เท่านั้น
    if (req.user.role === "user" && pet.owner.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    await pet.deleteOne();

    res.json({
      success: true,
      message: "Pet deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting pet:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// ==================== GET BOARDING HISTORY ====================
// 16
router.get("/:petId/history", authenticateToken, async (req, res) => {
  try {
    const { petId } = req.params;
    const BookingHistory = require("../models/BookingHistory");

    // Verify pet exists and user has access
    const pet = await Pet.findById(petId);
    if (!pet) {
      return res.status(404).json({
        success: false,
        message: "Pet not found",
      });
    }

    // Check access: owner or admin/staff
    if (
      req.user.role === "user" &&
      pet.owner.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied. Can only view your own pet's history.",
      });
    }

    const history = await BookingHistory.find({ petId })
      .populate("roomId", "zoneName dailyRate capacity")
      .sort({ checkOutDate: -1, createdAt: -1 })
      .lean();

    const formattedHistory = history.map((record) => ({
      _id: record._id,
      bookingId: record.bookingId,
      bookingNumber: record.bookingNumber,
      petName: record.petName,
      petType: record.petType,
      petBreed: record.petBreed,
      checkInDate: record.checkInDate,
      checkOutDate: record.checkOutDate,
      numberOfNights: record.numberOfNights,
      roomNumber: record.roomNumber,
      roomType: record.roomType,
      room: record.roomId,
      pricing: record.pricing,
      paymentStatus: record.paymentStatus,
      paymentMethod: record.paymentMethod,
      paymentDate: record.paymentDate,
      visitNumber: record.visitNumber,
      isPromotionEligible: record.isPromotionEligible,
      specialNotes: record.specialNotes,
      petStatusHistory: record.petStatusHistory,
      completedAt: record.completedAt,
      archivedAt: record.archivedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt
    }));

    res.json({
      success: true,
      data: formattedHistory,
    });
  } catch (error) {
    console.error("Error fetching pet boarding history:", error);
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// 17
router.post(
  "/clear-checked-out",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const checkedOutBookings = await Booking.find({ status: "checked-out" })
        .select("pet")
        .lean();

      if (checkedOutBookings.length === 0) {
        return res.json({
          success: true,
          data: {
            clearedCount: 0,
            message: "No checked-out bookings found",
          },
        });
      }

      const petIds = checkedOutBookings.map(booking => booking.pet).filter(id => id);

      const updateResult = await Pet.updateMany(
        { _id: { $in: petIds }, isActive: true },
        {
          $set: {
            isActive: false,
            archivedAt: new Date()
          }
        }
      );

      emitPetUpdate("pets-archived", {
        count: updateResult.modifiedCount,
        message: "Checked-out pets archived"
      });

      res.json({
        success: true,
        data: {
          clearedCount: updateResult.modifiedCount,
          message: `Archived ${updateResult.modifiedCount} checked-out pet(s)`,
        },
      });
    } catch (error) {
      console.error("Error clearing checked-out pets:", error);
      res.status(500).json({
        success: false,
        message: "Failed to clear checked-out pets",
      });
    }
  }
);

module.exports = router;
