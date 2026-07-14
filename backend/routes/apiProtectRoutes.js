// API ที่ต้องมี JWT และตรวจสอบสิทธิ์ก่อนเข้าใช้งาน
const express = require("express");
const router = express.Router();
const { 
  authenticateToken,  // ตรวจสอบว่า token ถูกต้องหรือไม่
  authorizeRole,      // ตรวจสอบว่า role ตรงตามสิทธิ์หรือไม่ เช่น admin
  checkResourceOwnership // ตรวจสอบว่าเป็นเจ้าของข้อมูลหรือ admin
} = require("../middleware/authMiddleware");

// ใช้ MongoDB (Mongoose) สำหรับข้อมูลผู้ใช้
const User = require('../models/User');

// Dashboard - ต้อง login ก่อนถึงเข้าได้
// 1
router.get("/dashboard", authenticateToken, async (req, res) => {
  try {
    // ค้นหาข้อมูลผู้ใช้จาก userId ใน token แต่ไม่เอา password กลับมา
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found"
      });
    }
    res.json({
      success: true,
      message: "Welcome to the protected dashboard",
      data: {
        user,
        dashboard: {
          welcomeMessage: `Hello, ${user.username}!`,
          serverTime: new Date().toISOString(),        // เวลา server ปัจจุบัน
          // ถ้าเป็น admin จะได้สิทธิ์เพิ่ม
          permissions: user.role === 'admin' ?
            ['read', 'write', 'delete', 'admin'] :
            ['read', 'write']
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to load dashboard" });
  }
});

// User Profile - ต้องเป็นเจ้าของ account หรือ admin
// 2
router.get("/profile/:userId", authenticateToken, checkResourceOwnership, async (req, res) => {
  try {
    const user = await User.findById(req.params.userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found"
      });
    }
    res.json({
      success: true,
      message: "Profile retrieved successfully",
      data: { user }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to load user profile" });
  }
});

// Protected Route: ดูโปรไฟล์ของตัวเอง
// 3
router.get("/profile", authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found"
      });
    }
    res.json({
      success: true,
      message: "Your profile retrieved successfully",
      data: { user }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to load your profile" });
  }
});

// Admin only - ดูรายชื่อผู้ใช้ทั้งหมด
//  ต้องเป็น role = admin เท่านั้น
// 4
router.get("/admin/users", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const users = await User.find({}, '-password');
    res.json({
      success: true,
      message: "All users retrieved successfully",
      data: {
        users,
        total: users.length,
        adminInfo: {
          requestedBy: req.user.username, // ใครเป็นคนขอข้อมูล
          requestTime: new Date().toISOString() // เวลา request
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch users" });
  }
});

// Admin only - ดูสถิติระบบ
// 5
router.get("/admin/stats", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const users = await User.find({}, '-password');
    const totalUsers = users.length;
    const adminUsers = users.filter(u => u.role === 'admin').length;
    const regularUsers = totalUsers - adminUsers;
    // ส่งข้อมูลสถิติกลับไป
    res.json({
      success: true,
      message: "System statistics retrieved successfully",
      data: {
        statistics: {
          totalUsers,    // จำนวนผู้ใช้ทั้งหมด
          adminUsers,   // จำนวน admin
          regularUsers, // จำนวนผู้ใช้ทั่วไป
          systemUptime: process.uptime(), // เวลาที่ server ทำงานอยู่ (หน่วยเป็นวินาที)
          lastUpdated: new Date().toISOString() //เก็บเวลาที่ ข้อมูลสถิติถูกคำนวณ/อัปเดตล่าสุด
        }
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: "Failed to fetch stats" });
  }
});

// User statistics for dashboard (admin only)
// 6
router.get("/users/stats", authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    const totalUsers = await User.countDocuments({ role: 'user' });
    const newThisMonth = await User.countDocuments({
      role: 'user',
      createdAt: { $gte: firstDayOfMonth }
    });

    res.json({
      success: true,
      message: "User statistics retrieved successfully",
      data: {
        total: totalUsers,
        newThisMonth
      }
    });
  } catch (error) {
    console.error('Error fetching user stats:', error);
    res.status(500).json({ success: false, message: "Failed to fetch user statistics" });
  }
});

// --------------------Update profile----------------------
const bcrypt = require('bcryptjs');
const {
  createOtpEntry,
  verifyOtpValue,
  getOtpData,
  deleteOtp,
  sendOtpToPhone,
} = require("../utils/otpHelper");

const multer = require("multer");

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Please upload PNG, JPG, or WEBP images."));
    }
  },
});

// 7
router.put("/profile", authenticateToken, upload.single("avatar"), async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const { username, password, firstName, lastName, phone, email, otp, displayName } = req.body;

    // Track which fields changed for response clarity
    const updatedFields = [];

    if (username) {
      user.username = username;
      user.displayName = displayName || username;
      updatedFields.push("username", "displayName");
    }

    if (displayName && !username) {
      user.displayName = displayName;
      updatedFields.push("displayName");
    }

    if (email) {
      user.email = email;
      updatedFields.push("email");
    }
    if (firstName) {
      user.firstName = firstName;
      updatedFields.push("firstName");
    }
    if (lastName) {
      user.lastName = lastName;
      updatedFields.push("lastName");
    }

    if (password) {
      user.password = bcrypt.hashSync(password, 10);
      updatedFields.push("password");
    }

    if (req.file) {
      const buffer = req.file.buffer.toString("base64");
      user.avatar = `data:${req.file.mimetype};base64,${buffer}`;
      updatedFields.push("avatar");
    }

    if (phone && phone !== user.phone) {
      // Require OTP verification before applying phone update
      if (!otp) {
        const { otp: generatedOtp, expiresIn } = createOtpEntry(`phone-change:${user._id}`, {
          purpose: "change-phone",
          context: { userId: user._id, newPhone: phone },
        });

        sendOtpToPhone(phone, generatedOtp);

        return res.status(202).json({
          success: true,
          message: "OTP required to confirm phone change",
          data: {
            otpRequired: true,
            expiresIn,
            phone,
            ...(process.env.NODE_ENV !== "production" && { otp: generatedOtp }),
          },
        });
      }

      try {
        const otpData = verifyOtpValue(`phone-change:${user._id}`, otp);
        if (otpData.purpose !== "change-phone") {
          return res.status(400).json({
            success: false,
            message: "OTP purpose mismatch",
          });
        }
        const pendingPhone = otpData.context && otpData.context.newPhone;
        if (!pendingPhone || pendingPhone !== phone) {
          return res.status(400).json({
            success: false,
            message: "OTP does not match the requested phone number",
          });
        }

        user.phone = phone;
        updatedFields.push("phone");
        deleteOtp(`phone-change:${user._id}`);
      } catch (otpError) {
        let statusCode = 400;
        let message = "Failed to verify OTP";

        if (otpError.message === "OTP_NOT_FOUND") {
          message = "No OTP found for this phone change request";
        } else if (otpError.message === "OTP_EXPIRED") {
          message = "OTP has expired";
        } else if (otpError.message === "OTP_INVALID") {
          message = "Invalid OTP";
        } else {
          statusCode = 500;
        }

        return res.status(statusCode).json({
          success: false,
          message,
        });
      }
    }

    await user.save();

    const userResponse = user.toObject();
    delete userResponse.password;

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: {
        user: userResponse,
        updatedFields,
      },
    });
  } catch (error) {
    if (error.message === "Invalid file type. Please upload PNG, JPG, or WEBP images.") {
      return res.status(400).json({ success: false, message: error.message });
    }

    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ success: false, message: "Avatar upload exceeds the 5MB limit" });
    }

    res.status(500).json({ success: false, message: "Failed to update profile" });
  }
});
//--------------------------------------------------

// 8
router.post("/users/walkin", authenticateToken, authorizeRole('staff', 'admin'), async (req, res) => {
  try {
    const { username, phone, displayName, email, firstName, lastName } = req.body;
    
    if (!username || !phone) {
      return res.status(400).json({ 
        success: false, 
        message: "Username and phone are required" 
      });
    }
    
    const existingUser = await User.findOne({ 
      $or: [{ username }, { phone }] 
    });
    
    if (existingUser) {
      return res.status(400).json({ 
        success: false, 
        message: "User with this username or phone already exists" 
      });
    }
    
    const defaultPassword = phone.slice(-4);
    const hashedPassword = bcrypt.hashSync(defaultPassword, 10);
    
    const newUser = new User({
      username,
      phone,
      displayName: displayName || username,
      email: email || `${username}@walkin.local`,
      firstName: firstName || '',
      lastName: lastName || '',
      password: hashedPassword,
      role: 'user',
      phoneVerified: true,
      emailVerified: false
    });
    
    await newUser.save();
    
    const userResponse = newUser.toObject();
    delete userResponse.password;
    
    res.status(201).json({
      success: true,
      message: "Walk-in customer created successfully",
      data: { 
        user: userResponse,
        defaultPassword: defaultPassword
      }
    });
  } catch (error) {
    console.error('Error creating walk-in user:', error);
    res.status(500).json({ 
      success: false, 
      message: "Failed to create walk-in customer" 
    });
  }
});

// 9
router.get("/test-token", authenticateToken, (req, res) => {
  res.json({
    success: true,
    message: "Token is valid",
    data: {
      tokenInfo: {
        userId: req.user.userId,
        username: req.user.username,
        role: req.user.role,
        tokenIssued: new Date(req.user.iat * 1000).toISOString(), // เวลาออก token
        tokenExpires: new Date(req.user.exp * 1000).toISOString() // เวลาหมดอายุ token
      }
    }
  });
});

module.exports = router;