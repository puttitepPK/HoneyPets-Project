// 🔧 Vaccine Management Routes - Admin & Staff
const express = require("express");
const router = express.Router();
const {
  authenticateToken,
  authorizeRole,
} = require("../middleware/authMiddleware");
const Pet = require("../models/Pet");
const Notification = require("../models/Notification");
const { emitNotification } = require("../socketConfig");

/**
 * @route GET /api/vaccine-management/pets
 * @desc Get all pets for vaccination management (pending & completed)
 * @access Admin, Staff
 */
// 1
router.get(
  "/pets",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { status } = req.query; // Filter by status: "all", "pending", "completed"

      let query = {};
      if (status === "pending") {
        query = { "vaccineStatusInfo.status": "pending" };
      }

      const pets = await Pet.find(query)
        .populate("owner", "username email displayName phone")
        .populate("vaccineStatusInfo.VA.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VB.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VC.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VD.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VE.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VF.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VG.administeredBy", "displayName role")
        .sort({ createdAt: -1 });

      // Map to readable format
      const mappedPets = pets.map(pet => ({
        _id: pet._id,
        name: pet.name,
        type: pet.type,
        owner: pet.owner,
        status: pet.status,
        vaccineStatus: {
          VA: pet.vaccineStatusInfo?.VA || { status: "not-administered" },
          VB: pet.vaccineStatusInfo?.VB || { status: "not-administered" },
          VC: pet.vaccineStatusInfo?.VC || { status: "not-administered" },
          VD: pet.vaccineStatusInfo?.VD || { status: "not-administered" },
          VE: pet.vaccineStatusInfo?.VE || { status: "not-administered" },
          VF: pet.vaccineStatusInfo?.VF || { status: "not-administered" },
          VG: pet.vaccineStatusInfo?.VG || { status: "not-administered" },
        },
        createdAt: pet.createdAt,
      }));

      res.json({
        success: true,
        message: "Pets retrieved successfully",
        data: {
          pets: mappedPets,
          total: mappedPets.length,
        },
      });
    } catch (error) {
      console.error("Error fetching pets for vaccination:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch pets",
        error: error.message,
      });
    }
  }
);

/**
 * @route GET /api/vaccine-management/pets/:petId
 * @desc Get detailed vaccination info for a specific pet
 * @access Admin, Staff
 */
// 2
router.get(
  "/pets/:petId",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const pet = await Pet.findById(req.params.petId)
        .populate("owner", "username email displayName phone")
        .populate("vaccineStatusInfo.VA.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VB.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VC.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VD.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VE.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VF.administeredBy", "displayName role")
        .populate("vaccineStatusInfo.VG.administeredBy", "displayName role");

      if (!pet) {
        return res.status(404).json({
          success: false,
          message: "Pet not found",
        });
      }

      res.json({
        success: true,
        message: "Pet vaccination details retrieved",
        data: { pet },
      });
    } catch (error) {
      console.error("Error fetching pet vaccination details:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch pet details",
        error: error.message,
      });
    }
  }
);

/**
 * @route PUT /api/vaccine-management/pets/:petId/vaccines/:vaccineCode
 * @desc Update vaccine status (mark as administered or reset)
 * @body { action: "administer" | "reset" }
 * @access Admin, Staff
 */
// 3
router.put(
  "/pets/:petId/vaccines/:vaccineCode",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { petId, vaccineCode } = req.params;
      const { action } = req.body; // "administer" or "reset"
      const staffId = req.user._id; // Current user (Admin or Staff)

      const validCodes = ["VA", "VB", "VC", "VD", "VE", "VF", "VG"];
      if (!validCodes.includes(vaccineCode)) {
        return res.status(400).json({
          success: false,
          message: "Invalid vaccine code",
        });
      }

      if (!["administer", "reset"].includes(action)) {
        return res.status(400).json({
          success: false,
          message: "Invalid action. Use 'administer' or 'reset'",
        });
      }

      const pet = await Pet.findById(petId).populate(
        "owner",
        "username email displayName"
      );

      if (!pet) {
        return res.status(404).json({
          success: false,
          message: "Pet not found",
        });
      }

      // Initialize vaccineStatusInfo if not exists
      if (!pet.vaccineStatusInfo) {
        pet.vaccineStatusInfo = {
          VA: { status: "not-administered" },
          VB: { status: "not-administered" },
          VC: { status: "not-administered" },
          VD: { status: "not-administered" },
          VE: { status: "not-administered" },
          VF: { status: "not-administered" },
          VG: { status: "not-administered" },
        };
      }

      if (!pet.vaccineStatusInfo[vaccineCode]) {
        pet.vaccineStatusInfo[vaccineCode] = {
          status: "not-administered",
        };
      }

      const oldStatus = pet.vaccineStatusInfo[vaccineCode].status;
      let newStatus;
      let message;

      if (action === "administer") {
        if (oldStatus === "completed") {
          return res.status(400).json({
            success: false,
            message: "Vaccine already marked as completed",
          });
        }

        newStatus = "completed";
        pet.vaccineStatusInfo[vaccineCode].status = "completed";
        pet.vaccineStatusInfo[vaccineCode].administeredBy = staffId;
        pet.vaccineStatusInfo[vaccineCode].administeredAt = new Date();

        message = `✅ วัคซีน ${vaccineCode} ของ ${pet.name} ได้รับการยืนยันแล้ว`;
      } else {
        // Reset action
        newStatus = "not-administered";
        pet.vaccineStatusInfo[vaccineCode].status = "not-administered";
        pet.vaccineStatusInfo[vaccineCode].administeredBy = null;
        pet.vaccineStatusInfo[vaccineCode].administeredAt = null;
        pet.vaccineStatusInfo[vaccineCode].pendingSince = null;

        message = `🔄 วัคซีน ${vaccineCode} ของ ${pet.name} ถูกรีเซ็ตแล้ว`;
      }

      pet.updatedAt = new Date();
      await pet.save();

      // 🔔 Create notification for pet owner
      const notification = await Notification.create({
        user: pet.owner._id,
        type: "vaccine_status_updated",
        title: "💉 อัพเดทสถานะวัคซีน",
        message: message,
        petId: pet._id,
        vaccineCode: vaccineCode,
        newStatus: newStatus,
      });

      // 🚀 Send real-time notification via Socket.IO
      emitNotification(pet.owner._id, {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        petId: notification.petId,
        petName: pet.name,
        vaccineCode: vaccineCode,
        newStatus: newStatus,
        read: false,
        createdAt: notification.createdAt,
      });

      res.json({
        success: true,
        message: `Vaccine ${action} successfully`,
        data: {
          pet: {
            _id: pet._id,
            name: pet.name,
            vaccineCode: vaccineCode,
            oldStatus: oldStatus,
            newStatus: newStatus,
            vaccineStatusInfo: pet.vaccineStatusInfo[vaccineCode],
          },
        },
      });
    } catch (error) {
      console.error("Error updating vaccine status:", error);
      res.status(500).json({
        success: false,
        message: "Failed to update vaccine status",
        error: error.message,
      });
    }
  }
);

/**
 * @route PUT /api/vaccine-management/pets/:petId/bulk-update
 * @desc Record multiple vaccines as PENDING (Step 1)
 * @body { vaccines: [{ code: "VA" }, ...] }
 * @access Admin, Staff
 */
// 4
router.put(
  "/pets/:petId/bulk-update",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { petId } = req.params;
      const { vaccines } = req.body; // Array of {code}
      const staffId = req.user._id;

      if (!Array.isArray(vaccines) || vaccines.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Provide array of vaccines to update",
        });
      }

      const pet = await Pet.findById(petId).populate(
        "owner",
        "username email displayName"
      );

      if (!pet) {
        return res.status(404).json({
          success: false,
          message: "Pet not found",
        });
      }

      // Initialize vaccineStatusInfo if not exists
      if (!pet.vaccineStatusInfo) {
        pet.vaccineStatusInfo = {
          VA: { status: "not-administered" },
          VB: { status: "not-administered" },
          VC: { status: "not-administered" },
          VD: { status: "not-administered" },
          VE: { status: "not-administered" },
          VF: { status: "not-administered" },
          VG: { status: "not-administered" },
        };
      }

      // Initialize adminVaccineInfo if not exists
      if (!pet.adminVaccineInfo) {
        pet.adminVaccineInfo = {
          status: "pending",
          types: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false }
        };
      }

      const updates = [];

      vaccines.forEach(({ code }) => {
        if (!["VA", "VB", "VC", "VD", "VE", "VF", "VG"].includes(code))
          return;

        if (!pet.vaccineStatusInfo[code]) {
          pet.vaccineStatusInfo[code] = { status: "not-administered" };
        }

        const oldStatus = pet.vaccineStatusInfo[code].status;

        // Set to PENDING (Step 1: Record)
        pet.vaccineStatusInfo[code].status = "pending";
        pet.vaccineStatusInfo[code].pendingSince = new Date();

        updates.push({
          code,
          oldStatus,
          newStatus: "pending",
        });
      });

      pet.updatedAt = new Date();
      await pet.save();

      // 🔔 Create notification for recording
      const vaccineCodes = updates.map(u => u.code).join(", ");
      const notification = await Notification.create({
        user: pet.owner._id,
        type: "vaccine_recorded",
        title: "💉 บันทึกวัคซีนแล้ว",
        message: `วัคซีน ${vaccineCodes} ของ ${pet.name} ได้บันทึกแล้ว (รอการยืนยัน)`,
        relatedData: { pet: pet._id },
        petId: pet._id,
        updates: updates,
      });

      // 🚀 Send real-time notification
      emitNotification(pet.owner._id, {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        petId: notification.petId,
        petName: pet.name,
        updates: updates,
        read: false,
        createdAt: notification.createdAt,
      });

      res.json({
        success: true,
        message: "Vaccines recorded as pending successfully",
        data: {
          pet: {
            _id: pet._id,
            name: pet.name,
            updates: updates,
          },
        },
      });
    } catch (error) {
      console.error("Error recording vaccines:", error);
      res.status(500).json({
        success: false,
        message: "Failed to record vaccines",
        error: error.message,
      });
    }
  }
);

/**
 * @route PUT /api/vaccine-management/pets/:petId/confirm-vaccines
 * @desc Confirm multiple PENDING vaccines as COMPLETED (Step 2)
 * @body { vaccines: [{ code: "VA" }, ...] }
 * @access Admin, Staff
 */
// 5
router.put(
  "/pets/:petId/confirm-vaccines",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { petId } = req.params;
      const { vaccines } = req.body; // Array of {code}
      const staffId = req.user._id;

      if (!Array.isArray(vaccines) || vaccines.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Provide array of vaccines to confirm",
        });
      }

      const pet = await Pet.findById(petId).populate(
        "owner",
        "username email displayName"
      );

      if (!pet) {
        return res.status(404).json({
          success: false,
          message: "Pet not found",
        });
      }

      // Initialize vaccineStatusInfo if not exists
      if (!pet.vaccineStatusInfo) {
        pet.vaccineStatusInfo = {
          VA: { status: "not-administered" },
          VB: { status: "not-administered" },
          VC: { status: "not-administered" },
          VD: { status: "not-administered" },
          VE: { status: "not-administered" },
          VF: { status: "not-administered" },
          VG: { status: "not-administered" },
        };
      }

      const updates = [];

      vaccines.forEach(({ code }) => {
        if (!["VA", "VB", "VC", "VD", "VE", "VF", "VG"].includes(code))
          return;

        if (!pet.vaccineStatusInfo[code]) {
          pet.vaccineStatusInfo[code] = { status: "not-administered" };
        }

        const oldStatus = pet.vaccineStatusInfo[code].status;

        // Set to COMPLETED (Step 2: Confirm)
        pet.vaccineStatusInfo[code].status = "completed";
        pet.vaccineStatusInfo[code].administeredBy = staffId;
        pet.vaccineStatusInfo[code].administeredAt = new Date();

        updates.push({
          code,
          oldStatus,
          newStatus: "completed",
        });
      });

      // 🆕 Synchronize adminVaccineInfo when vaccines are confirmed
      if (!pet.adminVaccineInfo) {
        pet.adminVaccineInfo = {
          status: "pending",
          types: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false },
          confirmedVaccines: { VA: false, VB: false, VC: false, VD: false, VE: false, VF: false, VG: false }
        };
      }

      // Update adminVaccineInfo.types and confirmedVaccines based on vaccineStatusInfo
      const allVaccineCodes = ["VA", "VB", "VC", "VD", "VE", "VF", "VG"];
      allVaccineCodes.forEach(code => {
        if (pet.vaccineStatusInfo[code] && pet.vaccineStatusInfo[code].status === "completed") {
          pet.adminVaccineInfo.types[code] = true;
          pet.adminVaccineInfo.confirmedVaccines[code] = true;
        }
      });

      // Update adminVaccineInfo.status based on completion
      const completedCount = allVaccineCodes.filter(code =>
        pet.vaccineStatusInfo[code] && pet.vaccineStatusInfo[code].status === "completed"
      ).length;

      const requiredVaccines = ["VA", "VB"]; // VA and VB are required
      const requiredCompleted = requiredVaccines.every(code =>
        pet.vaccineStatusInfo[code] && pet.vaccineStatusInfo[code].status === "completed"
      );

      if (requiredCompleted) {
        pet.adminVaccineInfo.status = "OK";
        pet.adminVaccineInfo.filledAt = new Date();

        // 🆕 If pet was approved_with_vaccine_required and now has required vaccines completed,
        // change status to fully approved
        if (pet.status === "approved_with_vaccine_required") {
          pet.status = "approved";
          console.log(`Pet ${pet.name} status changed from approved_with_vaccine_required to approved due to completed vaccinations`);
        }
      } else if (completedCount > 0) {
        pet.adminVaccineInfo.status = "pending";
      }

      pet.updatedAt = new Date();
      await pet.save();

      // 🔔 Create notification for confirmation
      const vaccineCodes = updates.map(u => u.code).join(", ");
      const notification = await Notification.create({
        user: pet.owner._id,
        type: "vaccine_confirmed",
        title: "💉 ยืนยันวัคซีนแล้ว",
        message: `วัคซีน ${vaccineCodes} ของ ${pet.name} ได้รับการยืนยันแล้ว`,
        relatedData: { pet: pet._id },
        petId: pet._id,
        updates: updates,
      });

      // 🚀 Send real-time notification
      emitNotification(pet.owner._id, {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        petId: notification.petId,
        petName: pet.name,
        updates: updates,
        read: false,
        createdAt: notification.createdAt,
      });

      res.json({
        success: true,
        message: "Vaccines confirmed successfully",
        data: {
          pet: {
            _id: pet._id,
            name: pet.name,
            updates: updates,
          },
        },
      });
    } catch (error) {
      console.error("Error confirming vaccines:", error);
      res.status(500).json({
        success: false,
        message: "Failed to confirm vaccines",
        error: error.message,
      });
    }
  }
);

/**
 * @route GET /api/vaccine-management/stats
 * @desc Get vaccination management statistics
 * @access Admin, Staff
 */
// 6
router.get(
  "/stats",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const totalPets = await Pet.countDocuments();
      const petsWithPending = await Pet.countDocuments({
        $or: [
          { "vaccineStatusInfo.VA.status": "pending" },
          { "vaccineStatusInfo.VB.status": "pending" },
          { "vaccineStatusInfo.VC.status": "pending" },
          { "vaccineStatusInfo.VD.status": "pending" },
          { "vaccineStatusInfo.VE.status": "pending" },
          { "vaccineStatusInfo.VF.status": "pending" },
          { "vaccineStatusInfo.VG.status": "pending" },
        ],
      });

      const vaccineStats = {
        VA: {
          total: await Pet.countDocuments({
            "vaccineStatusInfo.VA.status": { $ne: "not-administered" },
          }),
          completed: await Pet.countDocuments({
            "vaccineStatusInfo.VA.status": "completed",
          }),
          pending: await Pet.countDocuments({
            "vaccineStatusInfo.VA.status": "pending",
          }),
        },
        VB: {
          total: await Pet.countDocuments({
            "vaccineStatusInfo.VB.status": { $ne: "not-administered" },
          }),
          completed: await Pet.countDocuments({
            "vaccineStatusInfo.VB.status": "completed",
          }),
          pending: await Pet.countDocuments({
            "vaccineStatusInfo.VB.status": "pending",
          }),
        },
        VC: {
          total: await Pet.countDocuments({
            "vaccineStatusInfo.VC.status": { $ne: "not-administered" },
          }),
          completed: await Pet.countDocuments({
            "vaccineStatusInfo.VC.status": "completed",
          }),
          pending: await Pet.countDocuments({
            "vaccineStatusInfo.VC.status": "pending",
          }),
        },
      };

      res.json({
        success: true,
        message: "Vaccination statistics retrieved",
        data: {
          totalPets,
          petsWithPending,
          vaccineStats,
        },
      });
    } catch (error) {
      console.error("Error fetching vaccination stats:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch statistics",
        error: error.message,
      });
    }
  }
);

module.exports = router;