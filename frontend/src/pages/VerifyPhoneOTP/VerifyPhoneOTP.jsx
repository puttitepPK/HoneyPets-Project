import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import "./VerifyPhoneOTP.css";

function VerifyPhoneOTP() {
  const navigate = useNavigate();
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const pendingUpdateRaw = query.get("pendingUpdate");
  const phone = query.get("phone");

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [pendingUpdate, setPendingUpdate] = useState(null);
  const [expiresIn, setExpiresIn] = useState(null);
  const [timer, setTimer] = useState(300);
  const [canResend, setCanResend] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!pendingUpdateRaw) {
      setError("ไม่พบข้อมูลสำหรับการยืนยัน OTP");
      return;
    }

    try {
      const decoded = JSON.parse(decodeURIComponent(pendingUpdateRaw));
      setPendingUpdate(decoded);
      const expires = query.get("expiresIn");
      if (expires) {
        const expiresNumber = Number(expires);
        if (!Number.isNaN(expiresNumber)) {
          setExpiresIn(expiresNumber);
          setTimer(expiresNumber);
        }
      }
    } catch (parseError) {
      console.error("Failed to parse pending update", parseError);
      setError("ข้อมูลการยืนยัน OTP ไม่ถูกต้อง");
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimer((prevTimer) => {
        if (prevTimer <= 1) {
          setCanResend(true);
          clearInterval(interval);
          return 0;
        }
        return prevTimer - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []); // เอา timer ออกจาก dependency array

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    
    // ถ้าลบค่า (value ว่าง)
    if (value === "") {
      newOtp[index] = "";
      setOtp(newOtp);
      setError("");
      return;
    }
    
    // ถ้าใส่ค่าใหม่
    newOtp[index] = value;
    setOtp(newOtp);
    setError("");

    // ถ้ามีค่าและยังไม่ใช่ช่องสุดท้าย ให้กระโดดไปช่องถัดไป
    if (value && index < 5) {
      const nextInput = document.getElementById(`otp-${index + 1}`);
      if (nextInput) nextInput.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      const prevInput = document.getElementById(`otp-${index - 1}`);
      if (prevInput) prevInput.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text").slice(0, 6);
    if (!/^\d+$/.test(pastedData)) return;

    const newOtp = [...otp];
    for (let i = 0; i < pastedData.length; i++) {
      newOtp[i] = pastedData[i];
    }
    setOtp(newOtp);
  };

  const handleCancel = () => {
    window.location.href = "/page/edit-profile";
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleResendOTP = async () => {
    if (!canResend) return;

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("กรุณาเข้าสู่ระบบอีกครั้ง");
        setTimeout(() => {
          window.location.href = "/page/login";
        }, 1500);
        return;
      }

      const response = await fetch(
        "http://localhost:3000/api/protect/profile/resend-otp",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ phone }),
        }
      );

      const data = await response.json();

      if (response.ok) {
        setTimer(300);
        setCanResend(false);
        setOtp(["", "", "", "", "", ""]);
        alert("ส่ง OTP ใหม่สำเร็จ!");
      } else {
        setError(data.message || "ไม่สามารถส่ง OTP ใหม่ได้");
      }
    } catch (err) {
      console.error("Error resending OTP:", err);
      setError("เกิดข้อผิดพลาดในการส่ง OTP ใหม่");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    const otpCode = otp.join("");
    if (otpCode.length !== 6) {
      setError("กรุณากรอก OTP ครบ 6 หลัก");
      return;
    }

    if (!pendingUpdate) {
      setError("ไม่มีข้อมูลที่ต้องยืนยัน");
      return;
    }

    setSaving(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setError("กรุณาเข้าสู่ระบบอีกครั้ง");
        setTimeout(() => {
          window.location.href = "/page/login";
        }, 1500);
        return;
      }

      const payload = {
        ...pendingUpdate,
        phone,
        otp: otpCode,
      };

      const response = await fetch(
        "http://localhost:3000/api/protect/profile",
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (response.ok && data.success) {
        setSuccess(data.message || "ยืนยัน OTP สำเร็จ!");
        
        const updatedUser = data?.data?.user;
        if (updatedUser) {
          localStorage.setItem("user", JSON.stringify(updatedUser));
        }
        
        setTimeout(() => {
          window.location.href = "/page/edit-profile";
        }, 1500);
      } else {
        setError(data.message || "ไม่สามารถยืนยัน OTP ได้");
      }
    } catch (submitError) {
      console.error("Error verifying phone OTP:", submitError);
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อกับเซิร์ฟเวอร์");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="verify-phone-otp-page">
      <div className="verify-phone-card">
        <h2 className="verify-title">ยืนยัน OTP</h2>
        <p className="verify-subtitle">
          กรุณากรอก OTP ที่ส่งไปยังหมายเลข {phone}
        </p>
        
        <form onSubmit={handleSubmit}>
          {/* OTP Input Fields */}
          <div className="otp-inputs">
            {otp.map((digit, index) => (
              <input
                key={index}
                id={`otp-${index}`}
                type="text"
                maxLength="1"
                value={digit}
                onChange={(e) => handleChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                onPaste={handlePaste}
                className="otp-input"
                required
              />
            ))}
          </div>

          {/* Timer */}
          <div className="timer-section">
            {timer > 0 ? (
              <p className="timer-text">
                รหัสจะหมดอายุใน: <span className="timer-value">{formatTime(timer)}</span>
              </p>
            ) : (
              <p className="timer-expired">OTP หมดอายุแล้ว</p>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="message error-message">
              {error}
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="message success-message">
              {success}
            </div>
          )}

          {/* Buttons */}
          <div className="form-actions">
            <button
              type="button"
              onClick={handleCancel}
              className="btn btn-cancel"
              disabled={saving}
            >
              ยกเลิก
            </button>
            <button 
              type="submit" 
              className="btn btn-verify" 
              disabled={saving}
            >
              {saving ? "กำลังยืนยัน..." : "ยืนยัน OTP"}
            </button>
          </div>
        </form>

        {/* Resend OTP */}
        <div className="resend-section">
          <button
            onClick={handleResendOTP}
            disabled={!canResend}
            className={`resend-button ${canResend ? "active" : "disabled"}`}
          >
            ส่ง OTP ใหม่
          </button>
        </div>
      </div>
    </div>
  );
}

export default VerifyPhoneOTP;