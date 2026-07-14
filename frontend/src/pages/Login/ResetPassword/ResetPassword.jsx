import React, { useState, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import "./ResetPassword.css";

function ResetPassword() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const phone = location.state?.phone;

  useEffect(() => {
    if (!phone) {
      navigate("/page/forgot-password");
    }
  }, [phone, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("http://localhost:3000/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, newPassword, confirmPassword }),
      });

      const data = await res.json();

      if (res.ok) {
        alert("Password reset successful!");
        navigate("/page/login");
      } else {
        setError(data.message || "Failed to reset password");
      }
    } catch (err) {
      setError("Error connecting to server");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="resetpassword-page min-h-screen flex items-center justify-center p-5">
      <div className="flex bg-white rounded-3xl shadow-2xl overflow-hidden max-w-5xl w-full">
        {/* Left Section - Form */}
        <div className="flex-1 p-12 lg:p-16">
          <h2 className="text-4xl font-bold text-gray-600 mb-4">Reset Password</h2>
          <p className="text-gray-500 mb-8 text-sm">
            Please enter your new password for {phone}
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* New Password Field */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-2">
                New Password
              </label>
              <div className="relative">
                <span className="input-icon">🔒</span>
                <input
                  type="password"
                  placeholder="New Password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value.replace(/\s/g, ""))}
                  className="w-full pl-12 pr-4 py-3.5 text-base border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
                  required
                />
              </div>
            </div>

            {/* Confirm New Password Field */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-2">
                Confirm New Password
              </label>
              <div className="relative">
                <span className="input-icon">🔒</span>
                <input
                  type="password"
                  placeholder="Confirm New Password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value.replace(/\s/g, ""))}
                  className="w-full pl-12 pr-4 py-3.5 text-base border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
                  required
                />
              </div>
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg text-center">
                {error}
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-br from-purple-600 to-purple-700 text-white py-3.5 rounded-xl font-semibold text-base hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed mt-7"
            >
              {loading ? "Resetting..." : "Reset Password"}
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

export default ResetPassword;