// **Middleware สำหรับจัดการ Error ทั้งหมดในระบบ**
const errorHandler = (error, req, res, next) => {
  // แสดง log error บน console พร้อมวันที่ เวลา
  console.error(`[${new Date().toISOString()}] Error:`, error);

  // ค่าพื้นฐานของ error
  let statusCode = 500; // รหัส HTTP เริ่มต้น (Internal Server Error)
  let message = 'Internal Server Error'; // ข้อความเริ่มต้น
  let details = null; // รายละเอียดเพิ่มเติม

  // **ตรวจสอบประเภทของ error แล้วปรับค่าให้เหมาะสม**
  if (error.name === 'ValidationError') {
    // กรณีข้อมูลที่ส่งมาไม่ถูกต้อง เช่น form validation
    statusCode = 400;
    message = 'Validation Error';
    details = error.details || error.message;
  } else if (error.name === 'JsonWebTokenError') {
    // JWT token ไม่ถูกต้อง เช่น format ผิด
    statusCode = 401;
    message = 'Invalid Token';
  } else if (error.name === 'TokenExpiredError') {
    // JWT token หมดอายุ
    statusCode = 401;
    message = 'Token Expired';
  } else if (error.name === 'UnauthorizedError') {
    // ไม่มีสิทธิ์เข้าถึง เช่น ไม่มี token
    statusCode = 401;
    message = 'Unauthorized Access';
  } else if (error.code === 11000) {
    // MongoDB Duplicate Key Error เช่น email ซ้ำ
    statusCode = 409;
    message = 'Duplicate Entry';
    details = 'Resource already exists'; // ทรัพยากรนี้มีอยู่แล้ว
  } else if (error.statusCode) {
    // ถ้า error ถูกกำหนด statusCode มาจากที่อื่น เช่น throw custom error
    statusCode = error.statusCode;
    message = error.message;
  }

  // **ซ่อนรายละเอียด error ใน production mode**
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'Something went wrong'; // ไม่บอกข้อมูลภายในระบบ
    details = null;
  }

  // ส่ง response กลับไปยัง client
  res.status(statusCode).json({ 
    success: false,          // แจ้งว่า request ล้มเหลว
    message,                  // ข้อความ error
    ...(details && { details }),
    ...(process.env.NODE_ENV === 'development' && {  // ถ้ามีรายละเอียดเพิ่มเติมให้ส่งไปด้วย
      stack: error.stack, // แสดง stack trace เฉพาะตอน dev mode
      timestamp: new Date().toISOString() // เวลาเกิด error
    })
  });
};

module.exports = errorHandler; // export เพื่อใช้งานใน server.js