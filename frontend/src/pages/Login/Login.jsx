import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useUser } from "../../contexts/UserContext";
import "./Login.css";

function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { setUser } = useUser();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const res = await fetch("http://localhost:3000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usernameOrPhone: username, password }),
      });
      let data = {};
      try {
        data = await res.json();
      } catch (jsonErr) {
        setError("Invalid server response");
        return;
      }
      if (res.ok) {
        localStorage.setItem("token", data.data.token);
        localStorage.setItem("user", JSON.stringify(data.data.user));
        setUser(data.data.user);
        alert("Logged in!");
        navigate("/home");
      } else {
        if (data.errors && Array.isArray(data.errors)) {
          setError(data.errors.join("; "));
        } else {
          setError(data.message || "Login failed");
        }
      }
    } catch (error) {
      setError(error.message || "Network error: cannot connect to server");
    }
  };

  const handleGoogleLogin = () => {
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
          setUser(user);
          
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
    <div className="login-page min-h-screen flex items-center justify-center p-5">
      {/* Back to Home Button - Outside the card */}
      <button
        onClick={() => navigate("/home")}
        className="absolute top-8 left-8 z-20 bg-white/90 backdrop-blur-sm hover:bg-white text-gray-700 px-5 py-2.5 rounded-full shadow-lg flex items-center gap-2 transition-all duration-200 hover:-translate-x-1 hover:shadow-xl font-medium"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
          <path fillRule="evenodd" d="M9.707 16.707a1 1 0 01-1.414 0l-6-6a1 1 0 010-1.414l6-6a1 1 0 011.414 1.414L5.414 9H17a1 1 0 110 2H5.414l4.293 4.293a1 1 0 010 1.414z" clipRule="evenodd" />
        </svg>
        Back to Home
      </button>

      <div className="flex bg-white rounded-3xl shadow-2xl overflow-hidden max-w-5xl w-full relative">

        {/* Left Section - Form */}
        <div className="flex-1 p-12 lg:p-16">
          <h2 className="text-4xl font-bold text-gray-600 mb-10">User Login</h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Username/Phone Field */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-gray-600">
                  Username/Phone
                </label>
                <span className="text-xs text-gray-400">sign in?</span>
              </div>
              <div className="relative">
                <span className="input-icon">👤</span>
                <input
                  type="text"
                  placeholder="Username/Phone"
                  value={username}
                  onChange={(e) => setUsername(e.target.value.replace(/\s/g, ""))}
                  className="w-full pl-12 pr-4 py-3.5 text-base border-2 border-gray-200 rounded-xl bg-gray-50 focus:outline-none focus:border-purple-600 focus:bg-white transition-all"
                  required
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-sm font-medium text-gray-600">
                  Password
                </label>
                <Link
                  to="/page/forgot-password"
                  className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
                >
                  Forgot Password?
                </Link>
              </div>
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
              {password && (
                <p className="text-xs text-gray-400 mt-1.5 ml-1">
                  {/* Password is Incorrect. Please try again. */}
                </p>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="bg-red-50 text-red-600 text-sm p-3 rounded-lg text-center">
                {error}
              </div>
            )}

            {/* Buttons */}
            <div className="flex gap-3 pt-5">
              <button
                type="submit"
                className="flex-1 bg-gradient-to-br from-purple-600 to-purple-700 text-white py-3.5 rounded-xl font-semibold text-base hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
              >
                Login
              </button>
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="flex-1 bg-gradient-to-br from-purple-600 to-purple-700 text-white py-3.5 rounded-xl font-semibold text-base hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200"
              >
                Login with google
              </button>
            </div>
          </form>

          {/* Sign Up Link */}
          <div className="text-center mt-8">
            <p className="text-gray-500 text-sm mb-1">Don't have an account?</p>
            <Link
              to="/page/signup"
              className="inline-block bg-gradient-to-r from-blue-500 to-purple-600 text-white px-8 py-2.5 rounded-full font-semibold text-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 hover:from-blue-600 hover:to-purple-700"
            >
              Sign up now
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

          {/* Small Cat in Corner */}
          {/* <div className="small-cat">
            <div className="cat-head">
              <div className="cat-ear cat-ear-left">
                <div className="cat-ear-inner"></div>
              </div>
              <div className="cat-ear cat-ear-right">
                <div className="cat-ear-inner"></div>
              </div>
            </div>
          </div> */}
        </div>
      </div>
    </div>
  );
}

export default Login;