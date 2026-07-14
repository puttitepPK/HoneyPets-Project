import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import "./VerifyOTP.css";

function VerifyOTP() {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [timer, setTimer] = useState(300);
  const [canResend, setCanResend] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  
  const phone = location.state?.phone;
  const purpose = location.state?.purpose || 'register';
  const userData = location.state?.userData;

  useEffect(() => {
    if (!phone) {
      navigate("/page/signup");
      return;
    }

    const interval = setInterval(() => {
      setTimer((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [phone, navigate]);

  const handleChange = (index, value) => {
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const otpCode = otp.join("");
    if (otpCode.length !== 6) {
      setError("Please enter complete OTP");
      return;
    }

    try {
      const verifyRes = await fetch("http://localhost:3000/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, otp: otpCode }),
      });

      const verifyData = await verifyRes.json();

      if (verifyRes.ok) {
        if (purpose === 'register') {
          const registerRes = await fetch("http://localhost:3000/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(userData),
          });

          const registerData = await registerRes.json();

          if (registerRes.ok) {
            localStorage.setItem("token", registerData.data.token);
            if (registerData.data.user) {
              localStorage.setItem("user", JSON.stringify(registerData.data.user));
            }
            alert("Registration successful!");
            navigate("/home");
          } else {
            setError(registerData.message || "Registration failed");
          }
        } else if (purpose === 'reset-password') {
          navigate("/page/reset-password", { state: { phone } });
        }
      } else {
        setError(verifyData.message || "Invalid OTP");
      }
    } catch (err) {
      setError("Error connecting to server");
    }
  };

  const handleResendOTP = async () => {
    if (!canResend) return;

    try {
      const res = await fetch("http://localhost:3000/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose }),
      });

      const data = await res.json();

      if (res.ok) {
        setTimer(300);
        setCanResend(false);
        setOtp(["", "", "", "", "", ""]);
        alert("OTP resent successfully!");
      } else {
        setError(data.message || "Failed to resend OTP");
      }
    } catch (err) {
      setError("Error connecting to server");
    }
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <div className="verifyotp-page min-h-screen flex items-center justify-center p-5">
      <div className="flex bg-white rounded-3xl shadow-2xl overflow-hidden max-w-5xl w-full">
        {/* Left Section - Form */}
        <div className="flex-1 p-12 lg:p-16">
          <h2 className="text-4xl font-bold text-gray-600 mb-4">Verify OTP</h2>
          <p className="text-gray-500 mb-8 text-sm">
            Please enter the OTP sent to {phone}
          </p>
          
          <form onSubmit={handleSubmit}>
            {/* OTP Input Fields */}
            <div className="flex gap-3 justify-center mb-6">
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
                  className="w-14 h-14 text-center text-2xl font-semibold border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white focus:scale-105 transition-all"
                  required
                />
              ))}
            </div>

            {/* Timer */}
            <div className="text-center mb-6">
              {timer > 0 ? (
                <p className="text-gray-600 text-sm">
                  Code expires in: <span className="font-semibold">{formatTime(timer)}</span>
                </p>
              ) : (
                <p className="text-red-500 text-sm font-semibold">OTP has expired</p>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg text-center mb-6">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full bg-gradient-to-br from-purple-600 to-purple-700 text-white py-3.5 rounded-xl font-semibold text-base hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
            >
              Verify OTP
            </button>
          </form>

          {/* Resend OTP */}
          <div className="text-center mt-6">
            <button
              onClick={handleResendOTP}
              disabled={!canResend}
              className={`text-sm underline transition-colors ${
                canResend
                  ? "text-blue-500 hover:text-blue-600 cursor-pointer"
                  : "text-gray-400 cursor-not-allowed"
              }`}
            >
              Resend OTP
            </button>
          </div>
        </div>

        {/* Right Section - Welcome with Cat */}
        <div className="flex-1 bg-gradient-to-br from-yellow-200 to-orange-300 flex flex-col justify-center items-center p-12 relative overflow-hidden">
          <h1 className="text-6xl font-bold text-white text-center mb-15 z-10">
            Welcome
          </h1>
          
          {/* Cat Illustration */}
          <div className="cat-illustration">
            <img src="/public/ChatGPT Image Sep 15, 2025, 07_56_53 PM-Photoroom 7.png" alt="" />
            </div>
        </div>
      </div>
    </div>
  );
}

export default VerifyOTP;