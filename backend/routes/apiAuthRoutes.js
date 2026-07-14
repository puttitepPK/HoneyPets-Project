// ใช้สำหรับ การ Login/Register เพื่อสร้าง JWT
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");  // ใช้สำหรับ hash และตรวจสอบรหัสผ่าน
const Joi = require("joi");     // ใช้สำหรับ validate ข้อมูลที่ส่งเข้ามา
const passport = require("../middleware/passport");
const { authenticateToken } = require("../middleware/authMiddleware");
const router = express.Router();

const {
  createOtpEntry,
  verifyOtpValue,
  getOtpData,
  deleteOtp,
  sendOtpToPhone,
} = require("../utils/otpHelper");

// เริ่มต้น Google Login
// 1
router.get(
  "/google",
  passport.authenticate("google", {
    scope: ["profile", "email"],   // ขอข้อมูล profile และ email
    prompt: "select_account",    // บังคับให้เลือก account ใหม่ทุกครั้ง
  })
);

// Callback เมื่อ Google login เสร็จ
// 2
router.get(
  "/google/callback",
  passport.authenticate("google", { session: false, failureRedirect: "/" }),
  (req, res) => {
    // เมื่อ login ผ่าน Google สำเร็จ สร้าง JWT ให้ผู้ใช้
    const token = generateToken(req.user);

    // แปลงข้อมูล user เพื่อความปลอดภัย
    let userSafe = req.user;
    if (userSafe && typeof userSafe.toObject === "function") {
      userSafe = userSafe.toObject();
    }
    if (userSafe && userSafe.password) {
      delete userSafe.password;
    }

    // ส่งข้อมูลกลับไปที่หน้าเว็บ (frontend) ผ่านการ postMessage
    const payload = {
      source: "oauth",
      provider: "google",
      success: true,
      message: "Google OAuth login successful",
      token,
      user: userSafe,
      expiresIn: JWT_EXPIRES_IN,
    };

    // HTML หน้าที่จะแสดงหลังจาก login ผ่าน Google สำเร็จ
    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Google OAuth</title>
</head>
<body>
  <p>Login successful. You can close this window.</p>
  <script>
    (function () {
      try {
        var data = ${JSON.stringify(payload).replace(/</g, "\u003c")};
        if (window.opener && typeof window.opener.postMessage === 'function') {
          // In development, post to any origin. Restrict this in production.
          window.opener.postMessage(data, '*');
        }
      } catch (e) {}
      window.close();
    })();
  </script>
</body>
</html>`;

    // ส่ง HTML กลับไปที่ browser
    res.set("Content-Type", "text/html; charset=utf-8").send(html);
  }
);

const SECRET_KEY = process.env.SECRET_KEY || "secretKey"; // key สำหรับเข้ารหัส JWT
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "1h"; // อายุของ token

// ใช้ MongoDB (Mongoose) แทน in-memory users
const User = require("../models/User"); // โหลด model User จาก MongoDB

// Validation สำหรับ login และ register
const loginSchema = Joi.object({
  usernameOrPhone: Joi.string().min(3).max(30).required(),
  password: Joi.string().min(6).required(),
});

const registerSchema = Joi.object({
  username: Joi.string().alphanum().min(3).max(30).required(),
  phone: Joi.string().min(3).max(30).required(),
  password: Joi.string().min(6).required(),
  confirmPassword: Joi.string().valid(Joi.ref("password")).required(),
  role: Joi.string().valid("user", "admin").default("user"),
});

// OTP Storage (ในการใช้งานจริงควรใช้ Redis)
// NOTE: Shared via utils/otpHelper.js

// -------------------- Helper Function --------------------
// ฟังก์ชันสำหรับสร้าง JWT
const generateToken = (user) => {
  return jwt.sign(
    {
      userId: user._id,
      username: user.username,
      email: user.email,
      role: user.role,
    },
    SECRET_KEY,
    { expiresIn: JWT_EXPIRES_IN } // อายุของ token
  );
};

// -------------------- REGISTER --------------------

// Register endpoint
// 3
router.post("/register", async (req, res) => {
  try {
    // ตรวจสอบข้อมูลด้วย Joi
    const { error, value } = registerSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.details.map((detail) => detail.message),
      });
    }

    const { username, phone, password, role } = value;

    // เพิ่มการตรวจสอบว่ามี phone หรือไม่
    if (!phone) {
      return res.status(400).json({
        success: false,
        message: "Phone number is required for registration",
      });
    }

    // ตรวจสอบว่ามี user นี้แล้วหรือยัง (username หรือ phone ซ้ำ)
    const existingUser = await User.findOne({ $or: [{ username }, { phone }] });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User with this username or phone already exists",
      });
    }

    // สร้าง user ใหม่
    const avatars = ['👤', '🧑', '👨', '👩', '🧔', '👨‍🦰', '👩‍🦰'];
    const randomAvatar = avatars[Math.floor(Math.random() * avatars.length)];
    
    const newUserData = {
      username,  // จะถูกแปลงเป็นตัวเล็กอัตโนมัติ
      displayName: req.body.username,  // เก็บชื่อต้นฉบับ (ตัวพิมพ์ใหญ่-เล็กตามที่ user พิมพ์)
      phone,
      password: bcrypt.hashSync(password, 10),
      role: role || "user",
      avatar: randomAvatar
    };
    // Only set email if present and not null/empty
    if (req.body.email && req.body.email !== "" && req.body.email !== null) {
      newUserData.email = req.body.email;
    }
    const newUser = new User(newUserData);
    await newUser.save();

    // สร้าง token ให้ user ใหม่
    const token = generateToken(newUser);

    // ลบ password ก่อนส่ง response
    const userResponse = newUser.toObject();
    delete userResponse.password;

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
        user: userResponse,
        token,
        expiresIn: JWT_EXPIRES_IN,
      },
    });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during registration",
    });
  }
});

// -------------------- OTP ENDPOINTS --------------------

// ส่ง OTP สำหรับการสมัครสมาชิก
// 4
router.post("/send-otp", async (req, res) => {
  try {
    const { phone, purpose, username } = req.body; // purpose: 'register' or 'reset-password'

    if (!phone) {
      return res.status(400).json({
        success: false,
        message: "Phone number is required",
      });
    }

    if (purpose === 'register') {
      // ตรวจสอบว่าเบอร์นี้มีในระบบแล้วหรือยัง
      const existingUserByPhone = await User.findOne({ phone });
      if (existingUserByPhone) {
        return res.status(409).json({
          success: false,
          message: "Phone number already registered",
        });
      }

      if (username) {
        const normalizedUsername = username.toLowerCase();
        const existingUserByUsername = await User.findOne({ username: normalizedUsername });
        if (existingUserByUsername) {
          return res.status(409).json({
            success: false,
            message: "Username already taken",
          });
        }
      }
    } else if (purpose === 'reset-password') {
      // ตรวจสอบว่าเบอร์นี้มีในระบบหรือไม่
      const user = await User.findOne({ phone });
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "Phone number not found",
        });
      }
    }

    const { otp, expiresIn } = createOtpEntry(phone, {
      purpose: purpose || 'register',
      context: username ? { username } : undefined,
    });

    sendOtpToPhone(phone, otp);

    res.json({
      success: true,
      message: "OTP sent successfully",
      data: {
        phone,
        expiresIn,
        // ใน development แสดง OTP (ลบออกใน production)
        ...(process.env.NODE_ENV !== "production" && { otp })
      },
    });
  } catch (error) {
    console.error("Send OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to send OTP",
    });
  }
});

// ยืนยัน OTP
// 5
router.post("/verify-otp", async (req, res) => {
  try {
    const { phone, otp } = req.body;

    if (!phone || !otp) {
      return res.status(400).json({
        success: false,
        message: "Phone number and OTP are required",
      });
    }

    try {
      const otpData = verifyOtpValue(phone, otp);

      return res.json({
        success: true,
        message: "OTP verified successfully",
        data: {
          phone,
          verified: true,
          purpose: otpData.purpose,
        },
      });
    } catch (otpError) {
      let statusCode = 400;
      let message = "Failed to verify OTP";

      if (otpError.message === "OTP_NOT_FOUND") {
        message = "No OTP found for this phone number";
      } else if (otpError.message === "OTP_EXPIRED") {
        message = "OTP has expired";
      } else if (otpError.message === "OTP_INVALID") {
        message = "Invalid OTP";
      } else {
        statusCode = 500;
        message = "Failed to verify OTP";
      }

      return res.status(statusCode).json({
        success: false,
        message,
      });
    }
  } catch (error) {
    console.error("Verify OTP error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to verify OTP",
    });
  }
});

// -------------------- FORGOT PASSWORD --------------------

// รีเซ็ตรหัสผ่าน (หลังจากยืนยัน OTP แล้ว)
// 6
router.post("/reset-password", async (req, res) => {
  try {
    const { phone, newPassword, confirmPassword } = req.body;

    if (!phone || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Phone, new password, and confirm password are required",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match",
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters",
      });
    }

    // ตรวจสอบว่า OTP ถูกยืนยันแล้วหรือไม่
    const otpData = getOtpData(phone);
    if (!otpData || !otpData.verified || otpData.purpose !== 'reset-password') {
      return res.status(400).json({
        success: false,
        message: "Phone number not verified. Please verify OTP first.",
      });
    }

    // หา user และอัพเดทรหัสผ่าน
    const user = await User.findOne({ phone });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.password = bcrypt.hashSync(newPassword, 10);
    await user.save();

    // ลบ OTP หลังจากใช้งานเสร็จ
    deleteOtp(phone);

    res.json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reset password",
    });
  }
});

// -------------------- LOGIN --------------------

// Login endpoint
// 7
router.post("/login", async (req, res) => {
  try {
    // ตรวจสอบข้อมูลที่ส่งมาด้วย Joi
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        message: "Validation error",
        errors: error.details.map((detail) => detail.message),
      });
    }

    // ใหม่ (เพิ่ม 3 บรรทัดตรงกลาง)
    const { usernameOrPhone, password } = value;

    // แปลง usernameOrPhone เป็น lowercase เพื่อค้นหา
    const normalizedInput = usernameOrPhone.toLowerCase();

    // ค้นหา user ตาม username หรือ phone
    const user = await User.findOne({
      $or: [
        { username: normalizedInput }, // username ถูกเก็บเป็น lowercase ใน DB แล้ว
        { phone: usernameOrPhone } // phone ไม่ต้อง normalize
      ]
    });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid username/phone or password",
      });
    }

    // ตรวจสอบ password
    const isPasswordValid = bcrypt.compareSync(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid username/phone or password",
      });
    }

    // สร้าง token
    const token = generateToken(user);

    //ลบ password ก่อนส่ง response
    const userResponse = user.toObject();
    delete userResponse.password;

    res.json({
      success: true,
      message: "Login successful",
      data: {
        user: userResponse,
        token,
        expiresIn: JWT_EXPIRES_IN,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error during login",
    });
  }
});

// -------------------- REFRESH TOKEN --------------------

// Refresh token endpoint
// 8
router.post("/refresh", async (req, res) => {
  const authHeader = req.headers["authorization"];
  const token = authHeader && authHeader.split(" ")[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({
      success: false,
      message: "No token provided",
    });
  }

  try {
    // ตรวจสอบ token (แม้หมดอายุแล้วก็ตรวจสอบได้)
    const decoded = jwt.verify(token, SECRET_KEY, { ignoreExpiration: true });

    // หา user จากฐานข้อมูล
    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // สร้าง token ใหม่
    const newToken = generateToken(user);

    res.json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        token: newToken,
        expiresIn: JWT_EXPIRES_IN,
      },
    });
  } catch (error) {
    res.status(403).json({
      success: false,
      message: "Invalid token",
    });
  }
});

// -------------------- GET ALL USERS --------------------
// Get all users (for testing purposes)
// 9
router.get("/users", async (req, res) => {
  try {
    const users = await User.find({}, "-password"); // ดึงข้อมูล user แต่ไม่เอา password
    res.json({
      success: true,
      data: {
        users,
        total: users.length,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
});

// -------------------- DEV-ONLY Delete User --------------------
// DEV-only user deletion endpoints for testing resets
if (process.env.NODE_ENV !== "production") {
  // ลบ user ด้วย email
  // 10
  router.delete("/users/by-email/:email", async (req, res) => {
    try {
      const result = await User.deleteOne({ email: req.params.email });
      res.json({ success: true, deletedCount: result.deletedCount });
    } catch (err) {
      res
        .status(500)
        .json({ success: false, message: "Delete by email failed" });
    }
  });

  // ลบ user ด้วย googleId
  // 11
  router.delete("/users/by-google-id/:googleId", async (req, res) => {
    try {
      const result = await User.deleteOne({ googleId: req.params.googleId });
      res.json({ success: true, deletedCount: result.deletedCount });
    } catch (err) {
      res
        .status(500)
        .json({ success: false, message: "Delete by googleId failed" });
    }
  });

  // 12
  router.put("/upload-avatar", authenticateToken, async (req, res) => {
    try {
      const { avatar } = req.body;
      const userId = req.user.userId;

      if (!avatar) {
        return res.status(400).json({
          success: false,
          message: "Avatar image is required"
        });
      }

      if (!avatar.startsWith('data:image')) {
        return res.status(400).json({
          success: false,
          message: "Invalid image format. Please provide a valid image data URL"
        });
      }

      const maxSize = 5 * 1024 * 1024;
      if (avatar.length > maxSize) {
        return res.status(400).json({
          success: false,
          message: "Image size is too large. Maximum 5MB allowed"
        });
      }

      const user = await User.findByIdAndUpdate(
        userId,
        { avatar },
        { new: true }
      ).select('-password');

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "User not found"
        });
      }

      res.json({
        success: true,
        message: "Avatar uploaded successfully",
        data: { user }
      });
    } catch (error) {
      console.error('Error uploading avatar:', error);
      res.status(500).json({
        success: false,
        message: "Failed to upload avatar"
      });
    }
  });
}

module.exports = router;
