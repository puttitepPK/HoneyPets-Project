import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./ForgotPassword.css";

function ForgotPassword() {
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch("http://localhost:3000/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose: "reset-password" }),
      });

      const data = await res.json();

      if (res.ok) {
        alert("OTP sent to your phone!");
        navigate("/page/verify-otp", {
          state: { phone, purpose: "reset-password" },
        });
      } else {
        setError(data.message || "Failed to send OTP");
      }
    } catch (err) {
      setError("Error connecting to server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgotpassword-page min-h-screen flex items-center justify-center p-5">
      <div className="flex bg-white rounded-3xl shadow-2xl overflow-hidden max-w-5xl w-full">
        {/* Left Section - Form */}
        <div className="flex-1 p-12 lg:p-16">
          <h2 className="text-4xl font-bold text-gray-600 mb-4">Forgot Password</h2>
          <p className="text-gray-500 mb-8 text-sm">
            Please enter your registered phone number
          </p>

          <form onSubmit={handleSubmit}>
            {/* Phone Number Field */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-600 mb-2">
                Phone Number
              </label>
              <div className="relative">
                <span className="input-icon">📱</span>
                <input
                  type="text"
                  placeholder="Phone Number"
                  value={phone}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, "");
                    setPhone(value.slice(0, 10));
                  }}
                  className="w-full pl-12 pr-4 py-3.5 text-base border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
                  required
                />
              </div>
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
              disabled={loading}
              className="w-full bg-gradient-to-br from-purple-600 to-purple-700 text-white py-3.5 rounded-xl font-semibold text-base hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? "Sending..." : "Send OTP"}
            </button>
          </form>

          {/* Back to Login Link */}
          <div className="text-center mt-6">
            <Link
              to="/page/login"
              className="text-blue-500 hover:text-blue-600 transition-colors text-sm"
            >
              Back to Login
            </Link>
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

export default ForgotPassword;