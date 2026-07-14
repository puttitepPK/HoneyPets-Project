const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/User'); // โหลด model User จาก MongoDB

// Configure Passport to use Google OAuth
passport.use(new GoogleStrategy({
  clientID: process.env.GOOGLE_CLIENT_ID,               // ดึงจาก .env 
  clientSecret: process.env.GOOGLE_CLIENT_SECRET,
  callbackURL: '/api/auth/google/callback',            // URL ที่ Google จะเรียกกลับมา
}, async (accessToken, refreshToken, profile, done) => {   // callback เมื่อ Google ยืนยันตัวตนสำเร็จ
  try {
    // ตรวจสอบว่ามี user นี้ใน DB หรือไม่
    let user = await User.findOne({ googleId: profile.id });
    if (!user) {
      user = await User.create({
        googleId: profile.id,               // ID ของ Google
        email: profile.emails[0].value,     // อีเมลหลักจาก Google
        name: profile.displayName,         // ชื่อผู้ใช้
      });
    }
    // ส่ง user ไปยัง callback route
    return done(null, user); // ส่ง user object ไป callback route
  } catch (err) {
    return done(err, null); // ถ้ามี error ส่ง error ไป
  }
}));

// จัดการ session (แม้ว่าเราจะใช้ JWT แต่ passport บังคับให้ต้องมี)
passport.serializeUser((user, done) => done(null, user.id));
passport.deserializeUser((id, done) => User.findById(id).then(user => done(null, user)));

module.exports = passport;
