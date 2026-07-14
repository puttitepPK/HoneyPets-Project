// API สำหรับ Admin จัดการอนุมัติสัตว์เลี้ยง
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const {
  authenticateToken,
  authorizeRole,
} = require("../middleware/authMiddleware");
const Pet = require("../models/Pet");
const User = require("../models/User");
const Notification = require("../models/Notification"); // 👈 เพิ่ม
const { emitNotification } = require("../socketConfig"); // 👈 เพิ่มบรรทัดนี้

// Get all pets pending approval (admin and staff)
// 1
router.get(
  "/pets/pending",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const pendingPets = await Pet.find({ vaccinationStatus: "not-confirmed" })
        .populate("owner", "username email displayName")
        .sort({ createdAt: -1 });

      res.json({
        success: true,
        message: "Pending pets retrieved successfully",
        data: {
          pets: pendingPets,
          total: pendingPets.length,
        },
      });
    } catch (error) {
      console.error("Error fetching pending pets:", error);
      res
        .status(500)
        .json({ success: false, message: "Failed to fetch pending pets" });
    }
  }
);

// Get all pets (admin and staff)
// 2
router.get(
  "/pets/all",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const allPets = await Pet.find()
        .populate("owner", "username email displayName")
        .sort({ createdAt: -1 });

      const stats = {
        total: allPets.length,
        confirmed: allPets.filter((p) => p.vaccinationStatus === "confirmed")
          .length,
        pending: allPets.filter((p) => p.vaccinationStatus === "not-confirmed")
          .length,
      };

      res.json({
        success: true,
        message: "All pets retrieved successfully",
        data: {
          pets: allPets,
          stats,
        },
      });
    } catch (error) {
      console.error("Error fetching all pets:", error);
      res.status(500).json({ success: false, message: "Failed to fetch pets" });
    }
  }
);

// Approve pet vaccination (admin and staff)
// 3
router.put(
  "/pets/:petId/approve",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const pet = await Pet.findById(req.params.petId).populate(
        "owner",
        "username displayName email"
      );

      if (!pet) {
        return res
          .status(404)
          .json({ success: false, message: "Pet not found" });
      }

      const { zone } = req.body;

      if (zone && !["Happy Zone", "Royal Zone"].includes(zone)) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid zone selection" });
      }

      if (zone) {
        pet.zone = zone;
      }

      pet.vaccinationStatus = "confirmed";
      pet.rejectionReason = null;
      pet.rejectedAt = null;
      pet.updatedAt = new Date();
      await pet.save();

      // 🔔 สร้าง Notification
      const notification = await Notification.create({
        user: pet.owner._id,
        type: "pet_approved",
        title: "✅ วัคซีนได้รับการอนุมัติ",
        message: `ยินดีด้วย! วัคซีนของ ${pet.name} ได้รับการอนุมัติแล้ว คุณสามารถใช้บริการ Royal Zone ได้`,
        petId: pet._id,
      });

      // 🚀 ส่ง Real-time notification
      emitNotification(pet.owner._id, {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        petId: notification.petId,
        petName: pet.name,
        read: false,
        createdAt: notification.createdAt,
      });

      res.json({
        success: true,
        message: "Pet vaccination approved successfully",
        data: { pet },
      });
    } catch (error) {
      console.error("Error approving pet:", error);
      res
        .status(500)
        .json({ success: false, message: "Failed to approve pet" });
    }
  }
);

// Reject/Reset pet vaccination status (admin and staff)
// 4
router.put(
  "/pets/:petId/reject",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { reason } = req.body;

      if (!reason || !reason.trim()) {
        return res.status(400).json({
          success: false,
          message: "กรุณาระบุเหตุผลในการปฏิเสธ",
        });
      }

      const pet = await Pet.findByIdAndUpdate(
        req.params.petId,
        {
          vaccinationStatus: "not-confirmed",
          rejectionReason: reason,
          rejectedAt: new Date(),
        },
        { new: true }
      ).populate("owner", "username displayName email");

      // 🔔 สร้าง Notification
      const notification = await Notification.create({
        user: pet.owner._id,
        type: "pet_rejected",
        title: "❌ วัคซีนถูกปฏิเสธ",
        message: `วัคซีนของ ${pet.name} ถูกปฏิเสธ เหตุผล: ${reason}`,
        petId: pet._id,
      });

      // 🚀 ส่ง Real-time notification
      emitNotification(pet.owner._id, {
        _id: notification._id,
        type: notification.type,
        title: notification.title,
        message: notification.message,
        petId: notification.petId,
        petName: pet.name,
        read: false,
        createdAt: notification.createdAt,
      });

      res.json({
        success: true,
        message: "ปฏิเสธสำเร็จและส่งการแจ้งเตือนแล้ว",
        data: { pet },
      });
    } catch (error) {
      res.status(500).json({ success: false, message: "Failed to reject pet" });
    }
  }
);

// Update pet details (admin and staff)
// 5
router.put(
  "/pets/:petId",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const pet = await Pet.findById(req.params.petId).populate('owner', 'displayName email');
      if (!pet) {
        return res
          .status(404)
          .json({ success: false, message: "Pet not found" });
      }

      const {
        name,
        type,
        species,
        birthYear,
        weight,
        color,
        gender,
        healthNotes,
        allergies,
        specialNeeds,
        zone,
        status,
      } = req.body;

      // Update basic pet information
      if (name !== undefined) pet.name = name;
      if (type !== undefined) pet.type = type;
      if (species !== undefined) pet.species = species;
      if (birthYear !== undefined) pet.birthYear = birthYear;
      if (weight !== undefined) pet.weight = weight;
      if (color !== undefined) pet.color = color;
      if (gender !== undefined) pet.gender = gender;
      if (healthNotes !== undefined) pet.healthNotes = healthNotes;
      if (allergies !== undefined) pet.allergies = Array.isArray(allergies) ? allergies : [];
      if (specialNeeds !== undefined) pet.specialNeeds = specialNeeds;

      // Update zone (admin can manually assign zone)
      if (zone !== undefined) {
        const validZones = ['Cat Zone', 'Small Dog Zone', 'Large Dog Zone', null];
        if (validZones.includes(zone)) {
          pet.zone = zone;
        } else {
          return res.status(400).json({
            success: false,
            message: "Invalid zone selection"
          });
        }
      }

      // Update approval status
      if (status !== undefined) {
        const validStatuses = ['pending', 'approved', 'approved_with_vaccine_required', 'rejected'];
        if (validStatuses.includes(status)) {
          pet.status = status;
          if (status === 'approved') {
            pet.approvedAt = new Date();
            pet.approvedBy = req.user.userId;
          } else if (status === 'rejected') {
            pet.rejectedAt = new Date();
            pet.rejectedBy = req.user.userId;
          }
        }
      }

      pet.updatedAt = new Date();
      await pet.save();

      // Create notification for status changes
      if (status && ['approved', 'rejected'].includes(status)) {
        const notificationType = status === 'approved' ? 'pet_approved' : 'pet_rejected';
        const notificationTitle = status === 'approved' ? '✅ สัตว์เลี้ยงได้รับการอนุมัติ' : '❌ สัตว์เลี้ยงถูกปฏิเสธ';
        const notificationMessage = status === 'approved'
          ? `สัตว์เลี้ยง ${pet.name} ได้รับการอนุมัติแล้ว คุณสามารถทำการจองได้`
          : `สัตว์เลี้ยง ${pet.name} ถูกปฏิเสธการอนุมัติ`;

        const notification = await Notification.create({
          user: pet.owner._id,
          type: notificationType,
          title: notificationTitle,
          message: notificationMessage,
          relatedData: { pet: pet._id }
        });

        // Emit real-time notification
        emitNotification(pet.owner._id, {
          _id: notification._id,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          read: false,
          createdAt: notification.createdAt
        });
      }

      res.json({
        success: true,
        message: "Pet updated successfully",
        data: { pet },
      });
    } catch (error) {
      console.error("Error updating pet:", error);
      res.status(500).json({ success: false, message: "Failed to update pet" });
    }
  }
);

// Get admin statistics
// 6
router.get(
  "/stats",
  authenticateToken,
  authorizeRole("admin"),
  async (req, res) => {
    try {
      const totalUsers = await User.countDocuments();
      const totalPets = await Pet.countDocuments();
      const confirmedPets = await Pet.countDocuments({
        vaccinationStatus: "confirmed",
      });
      const pendingPets = await Pet.countDocuments({
        vaccinationStatus: "not-confirmed",
      });

      res.json({
        success: true,
        message: "Admin statistics retrieved successfully",
        data: {
          users: totalUsers,
          pets: {
            total: totalPets,
            confirmed: confirmedPets,
            pending: pendingPets,
          },
        },
      });
    } catch (error) {
      console.error("Error fetching admin stats:", error);
      res
        .status(500)
        .json({ success: false, message: "Failed to fetch statistics" });
    }
  }
);

// ==================== USER MANAGEMENT ENDPOINTS ====================

// Get users by role - for AdminManageusers component
// GET /api/admin/users?role=user|staff|admin
// Staff can only view customers (role=user)
// 7
router.get(
  "/users",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { role } = req.query;

      // Validate role parameter
      if (!role || !["user", "staff", "admin"].includes(role)) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid role parameter. Must be one of: user, staff, admin",
        });
      }

      // ✅ STAFF RESTRICTION: Staff can only view customers (role=user)
      if (req.user.role === "staff" && role !== "user") {
        return res.status(403).json({
          success: false,
          message: `Staff members can only view customers. Access denied for role: ${role}`,
        });
      }

      // Find users by role
      const users = await User.find({ role }, "-password").lean();

      // Enrich data based on role
      const enrichedUsers = users.map((user) => {
        const userData = {
          _id: user._id,
          username: user.username,
          displayName: user.displayName,
          email: user.email,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
          lastLogin: user.lastLogin,
        };

        // Add role-specific data
        if (role === "user" && user.stats) {
          userData.stats = {
            totalBookings: user.stats.totalBookings || 0,
            totalSpent: user.stats.totalSpent || 0,
          };
        } else if ((role === "staff" || role === "admin") && user.staffInfo) {
          userData.staffInfo = {
            employeeId: user.staffInfo.employeeId,
            position: user.staffInfo.position,
            department: user.staffInfo.department,
          };
        }

        return userData;
      });

      res.json({
        success: true,
        data: enrichedUsers,
        total: enrichedUsers.length,
        message: `Retrieved ${enrichedUsers.length} ${role} users`,
      });
    } catch (error) {
      console.error("Error fetching users by role:", error);
      res.status(500).json({
        success: false,
        message: "Failed to fetch users by role",
      });
    }
  }
);

// Create new user
// POST /api/admin/users
// Staff can only create customers (role=user)
// 8
router.post(
  "/users",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { username, email, displayName, phone, password, role, isActive } = req.body;

      // Validate required fields
      if (!username || !email || !displayName || !password || !role) {
        return res.status(400).json({
          success: false,
          message: "Missing required fields: username, email, displayName, password, role",
        });
      }

      // ✅ STAFF RESTRICTION: Staff can only create customers (role=user)
      if (req.user.role === "staff" && role !== "user") {
        return res.status(403).json({
          success: false,
          message: "Staff members can only create customer accounts (role=user). Cannot create role: " + role,
        });
      }

      // Check if user already exists
      const existingUser = await User.findOne({ $or: [{ username }, { email }] });
      if (existingUser) {
        return res.status(400).json({
          success: false,
          message: "Username or email already exists",
        });
      }

      // Determine final role (ADMIN ONLY for non-user roles)
      let finalRole = role;
      if (req.user.role === "staff") {
        // Staff can ONLY create users with role=user, already validated above
        finalRole = "user";
      } else if (req.user.role === "admin") {
        // Admin can create any role
        if (!["user", "staff", "admin"].includes(role)) {
          return res.status(400).json({
            success: false,
            message: "Invalid role. Must be: user, staff, or admin",
          });
        }
      }

      // Create new user
      const newUser = new User({
        username,
        email,
        displayName,
        phone: phone || "",
        password: bcrypt.hashSync(password, 10),
        role: finalRole,
        isActive: isActive !== undefined ? isActive : true,
      });

      await newUser.save();

      // Return user without password
      const userResponse = newUser.toObject();
      delete userResponse.password;

      res.status(201).json({
        success: true,
        message: "User created successfully",
        data: userResponse,
      });
    } catch (error) {
      console.error("Error creating user:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Failed to create user",
      });
    }
  }
);

// Update user
// PUT /api/admin/users/:userId
// Staff can only update customers (role=user)
// 9
router.put(
  "/users/:userId",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { username, email, displayName, phone, password, role, isActive } = req.body;

      // Check if user exists
      const user = await User.findById(userId);
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      // ✅ STAFF RESTRICTION: Staff can only edit customers (role=user)
      if (req.user.role === "staff" && user.role !== "user") {
        return res.status(403).json({
          success: false,
          message: `Staff members can only edit customers. Cannot edit role: ${user.role}`,
        });
      }

      // ✅ STAFF RESTRICTION: Staff cannot modify ANY user's role
      if (req.user.role === "staff" && role) {
        return res.status(403).json({
          success: false,
          message: "Staff members do not have permission to change user roles",
        });
      }

      // Check if username/email are being changed and if they already exist
      if (username && username !== user.username) {
        const existingUsername = await User.findOne({ username });
        if (existingUsername) {
          return res.status(400).json({
            success: false,
            message: "Username already exists",
          });
        }
        user.username = username;
      }

      if (email && email !== user.email) {
        const existingEmail = await User.findOne({ email });
        if (existingEmail) {
          return res.status(400).json({
            success: false,
            message: "Email already exists",
          });
        }
        user.email = email;
      }

      // Update fields (ADMIN ONLY: role changes)
      if (displayName) user.displayName = displayName;
      if (phone !== undefined) user.phone = phone;
      
      // Only ADMIN can update role
      if (req.user.role === "admin") {
        if (role && ["user", "staff", "admin"].includes(role)) {
          user.role = role;
        } else if (role) {
          return res.status(400).json({
            success: false,
            message: "Invalid role. Must be: user, staff, or admin",
          });
        }
      }
      
      if (isActive !== undefined) user.isActive = isActive;

      // Update password only if provided
      if (password && password.trim()) {
        user.password = bcrypt.hashSync(password, 10);
      }

      await user.save();

      // Return user without password
      const userResponse = user.toObject();
      delete userResponse.password;

      res.json({
        success: true,
        message: "User updated successfully",
        data: userResponse,
      });
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({
        success: false,
        message: error.message || "Failed to update user",
      });
    }
  }
);

// Update user status - toggle active/inactive
// PATCH /api/admin/users/:userId/status
// Staff can only toggle customer status (role=user)
// 10
router.patch(
  "/users/:userId/status",
  authenticateToken,
  authorizeRole("admin", "staff"),
  async (req, res) => {
    try {
      const { userId } = req.params;
      const { isActive } = req.body;

      if (typeof isActive !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "isActive must be a boolean",
        });
      }

      // ✅ STAFF RESTRICTION: Check if staff can modify this user
      if (req.user.role === "staff") {
        const user = await User.findById(userId);
        if (!user) {
          return res.status(404).json({
            success: false,
            message: "User not found",
          });
        }
        if (user.role !== "user") {
          return res.status(403).json({
            success: false,
            message: `Staff members can only toggle customer status. Cannot modify role: ${user.role}`,
          });
        }
      }

      const user = await User.findByIdAndUpdate(
        userId,
        { isActive },
        { new: true }
      ).select("-password");

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      res.json({
        success: true,
        message: "User status updated successfully",
        data: user,
      });
    } catch (error) {
      console.error("Error updating user status:", error);
      res.status(500).json({
        success: false,
        message: "Failed to update user status",
      });
    }
  }
);

// Delete user
// DELETE /api/admin/users/:userId
// 11
router.delete(
  "/users/:userId",
  authenticateToken,
  authorizeRole("admin"),
  async (req, res) => {
    try {
      const { userId } = req.params;

      const user = await User.findByIdAndDelete(userId);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found",
        });
      }

      res.json({
        success: true,
        message: "User deleted successfully",
        data: { deletedId: userId },
      });
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({
        success: false,
        message: "Failed to delete user",
      });
    }
  }
);

// Recalculate user stats from booking history (Admin only)
// POST /api/admin/recalculate-stats
// Body: { userId } - leave empty to recalculate all users
// 12
router.post(
  "/recalculate-stats",
  authenticateToken,
  authorizeRole("admin"),
  async (req, res) => {
    try {
      const { userId } = req.body;
      const { recalculateUserStats, recalculateAllUserStats } = require("../utils/statsCalculation");

      let result;
      if (userId) {
        result = await recalculateUserStats(userId);
      } else {
        result = await recalculateAllUserStats();
      }

      if (result.success) {
        res.json(result);
      } else {
        res.status(400).json(result);
      }
    } catch (error) {
      console.error("Error recalculating stats:", error);
      res.status(500).json({
        success: false,
        message: "Failed to recalculate stats",
        error: error.message
      });
    }
  }
);

module.exports = router;