const jwt = require("jsonwebtoken");  // ใช้สำหรับสร้างและตรวจสอบ JWT
const SECRET_KEY = process.env.SECRET_KEY || "secretKey"; // ดึงค่า SECRET_KEY จาก .env ถ้าไม่มีให้ใช้ "secretKey" เป็นค่าเริ่มต้น

// **Middleware หลักสำหรับตรวจสอบ JWT Token**
function authenticateToken(req, res, next) {
  const authHeader = req.headers["authorization"]; // ดึงค่า Authorization Header เช่น "Bearer <token>"
  const token = authHeader && authHeader.split(" ")[1]; // Bearer <token> (ตัด "Bearer" ออก เหลือแค่ token)
  
  // ถ้าไม่มี token ส่ง error กลับไป
  if (!token) {
    return res.status(401).json({ 
      success: false,
      message: "Access token required"  // บอกว่าจำเป็นต้องมี token
    });
  }

  // ตรวจสอบความถูกต้องของ token
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      let message = "Invalid token"; // ข้อความ error เริ่มต้น
      if (err.name === "TokenExpiredError") {
        message = "Token has expired"; // token หมดอายุ
      } else if (err.name === "JsonWebTokenError") {
        message = "Invalid token format"; // token ไม่ถูกต้อง
      }
      
      return res.status(403).json({ 
        success: false,
        message,
        tokenExpired: err.name === "TokenExpiredError" // ส่งค่า true ถ้า token หมดอายุ
      });
    }
    
    req.user = user; // เก็บข้อมูล user จาก token ลงใน req เพื่อใช้ใน route ต่อไป
    next(); // ไปยัง middleware หรือ route ถัดไป
  });
}

//**Middleware สำหรับตรวจสอบสิทธิ์ตาม role**
function authorizeRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "User not authenticated" // ยังไม่ได้ login
      });
    }

    // ถ้า role ของ user ไม่ตรงกับ role ที่กำหนดไว้
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required roles: ${roles.join(", ")}. Your role: ${req.user.role}` // แสดงว่าต้องใช้ role อะไรบ้าง และ role ของ user ตอนนี้คืออะไร
      });
    }

    next(); // ผ่านการตรวจสอบ role
  };
}

// **Middleware ที่ไม่บังคับต้องมี token**
// ใช้ในกรณีที่ผู้ใช้ไม่ login ก็ยังเข้ามาดูข้อมูลได้
function optionalAuth(req, res, next) {
  const authHeader = req.headers["authorization"];  // ดึงค่า Authorization 
  const token = authHeader && authHeader.split(" ")[1]; // ตัด Bearer ออก
  
  // ถ้าไม่มี token ให้ req.user = null และไป next ได้เลย
  if (!token) {
    req.user = null;
    return next();
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      req.user = null; // token ผิดพลาด ไม่ต้องให้ข้อมูล user
    } else {
      req.user = user; // token ถูกต้อง เก็บข้อมูล user
    }
    next();
  });
}

// **Middleware ตรวจสอบว่า user เป็นเจ้าของ resource หรือไม่**
// เช่น /api/user/:userId ต้องตรวจสอบว่า userId ตรงกับใน token หรือเป็น admin
function checkResourceOwnership(req, res, next) {
  const resourceUserId = parseInt(req.params.userId); // userId จาก URL parameter
  const currentUserId = req.user.userId; // userId จาก token
  const currentUserRole = req.user.role; // role จาก token

  // ถ้าเป็น admin หรือ userId ของ resource ตรงกับ userId ที่ login อยู่
  if (currentUserRole === 'admin' || currentUserId === resourceUserId) {
    next(); // ผ่าน 
  } else {
    // ถ้าไม่ใช่เจ้าของ resource และไม่ใช่ admin ห้ามเข้าถึง
    res.status(403).json({
      success: false,
      message: "Access denied. You can only access your own resources."
    });
  }
}

module.exports = {
  authenticateToken,
  authorizeRole,
  optionalAuth,
  checkResourceOwnership
};