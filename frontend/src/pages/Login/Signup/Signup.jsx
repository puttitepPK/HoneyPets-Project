import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./Signup.css";

function Signup() {
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("http://localhost:3000/api/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone, purpose: "register", username }),
      });

      const data = await res.json();

      if (res.ok) {
        const userData = {
          username,
          phone,
          password,
          confirmPassword,
        };

        alert("OTP sent to your phone!");
        navigate("/page/verify-otp", {
          state: { phone, purpose: "register", userData },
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

  const handleGoogleSignup = () => {
    const oauthWindow = window.open(
      "http://localhost:3000/api/auth/google",
      "_blank",
      "width=500,height=600"
    );

    const messageHandler = (event) => {
      console.log("Received message:", event.data);
      console.log("Origin:", event.origin);
      
      if (event.origin === "http://localhost:3000" || event.origin.startsWith("http://localhost:3000")) {
        const { token, success, user } = event.data || {};
        
        if (success && token) {
          localStorage.setItem("token", token);
          localStorage.setItem("user", JSON.stringify(user));
          
          window.removeEventListener("message", messageHandler);
          
          if (oauthWindow && !oauthWindow.closed) {
            oauthWindow.close();
          }
          
          alert("Google OAuth successful!");
          navigate("/home");
        }
      }
    };

    window.addEventListener("message", messageHandler);

    const checkWindowClosed = setInterval(() => {
      if (oauthWindow && oauthWindow.closed) {
        clearInterval(checkWindowClosed);
        window.removeEventListener("message", messageHandler);
      }
    }, 1000);
  };

  return (
    <div className="signup-page min-h-screen flex items-center justify-center p-5">
      <div className="flex bg-white rounded-3xl shadow-2xl overflow-hidden max-w-5xl w-full">
        {/* Left Section - Form */}
        <div className="flex-1 p-12 lg:p-16">
          <h2 className="text-4xl font-bold text-gray-600 mb-10">Sign in</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username Field */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-2">
                Username
              </label>
              <div className="relative">
                <span className="input-icon">👤</span>
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
                  className="w-full pl-12 pr-4 py-3.5 text-base border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
                  required
                />
              </div>
            </div>

            {/* Phone Number Field */}
            <div>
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

            {/* Password Field */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-2">
                Password
              </label>
              <div className="relative">
                <span className="input-icon">🔒</span>
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value.replace(/\s/g, ""))}
                  className="w-full pl-12 pr-4 py-3.5 text-base border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
                  required
                />
              </div>
            </div>

            {/* Confirm Password Field */}
            <div>
              <label className="block text-sm font-medium text-gray-600 mb-2">
                Confirm Password
              </label>
              <div className="relative">
                <span className="input-icon">🔒</span>
                <input
                  type="password"
                  placeholder="Confirm Password"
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
              {loading ? "Sending OTP..." : "Sign in"}
            </button>
          </form>

          {/* Login Link */}
          <div className="text-center mt-6">
            <Link
              to="/page/login"
              className="text-blue-500 hover:text-blue-600 transition-colors text-sm"
            >
              Already have an account? Login
            </Link>
          </div>
        </div>

        {/* Right Section - Welcome with Cat */}
        <div className="flex-1 bg-gradient-to-br from-yellow-200 to-orange-300 flex flex-col justify-center items-center p-12 relative overflow-hidden">
          <h1 className="text-6xl font-bold text-white text-center mb-10 z-10">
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

export default Signup;