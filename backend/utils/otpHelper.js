const otpStore = new Map();

function generateOTP() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

function sendOtpToPhone(phone, otp) {
  console.log(`📱 Sending OTP to ${phone}: ${otp}`); // Replace with SMS integration in production
  return true;
}

function createOtpEntry(key, { purpose, context }) {
  const otp = generateOTP();
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

  otpStore.set(key, {
    otp,
    expiresAt,
    verified: false,
    purpose,
    context,
  });

  return {
    otp,
    expiresIn: 300,
  };
}

function verifyOtpValue(key, otp) {
  const otpData = otpStore.get(key);
  if (!otpData) {
    throw new Error("OTP_NOT_FOUND");
  }

  if (Date.now() > otpData.expiresAt) {
    otpStore.delete(key);
    throw new Error("OTP_EXPIRED");
  }

  if (otpData.otp !== otp) {
    throw new Error("OTP_INVALID");
  }

  otpData.verified = true;
  otpStore.set(key, otpData);
  return otpData;
}

function getOtpData(key) {
  return otpStore.get(key) || null;
}

function deleteOtp(key) {
  otpStore.delete(key);
}

module.exports = {
  createOtpEntry,
  verifyOtpValue,
  getOtpData,
  deleteOtp,
  generateOTP,
  otpStore,
  sendOtpToPhone,
};