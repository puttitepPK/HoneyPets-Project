// SharedHeader.jsx
import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import NotificationBell from "./NotificationBell";
import "./SharedHeader.css";

function SharedHeader() {
  const [user, setUser] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");
  const navigate = useNavigate();
  const menuRef = useRef(null);

  useEffect(() => {
    // Add animation keyframes to document
    if (!document.getElementById('dropdown-animation')) {
      const style = document.createElement('style');
      style.id = 'dropdown-animation';
      style.textContent = `
        @keyframes slideDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `;
      document.head.appendChild(style);
    }

    // ดึงข้อมูล user จาก localStorage
    const token = localStorage.getItem("token");
    const userData = localStorage.getItem("user");

    if (token && userData) {
      try {
        const parsedUser = JSON.parse(userData);
        setUser(parsedUser);
        setAvatarPreview(parsedUser.avatar || "");
      } catch (e) {
        console.error("Failed to parse user data", e);
        localStorage.removeItem("user");
        setUser(null);
        setAvatarPreview("");
      }
    }

    // ปิด menu เมื่อคลิกข้างนอก
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowMenu(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setAvatarPreview("");
    setShowMenu(false);
    alert("ออกจากระบบสำเร็จ!");
    navigate("/page/login");
  };

  const toggleMenu = () => {
    setShowMenu(!showMenu);
  };

  const renderAvatar = () => {
    if (avatarPreview) {
      return (
        <img
          src={avatarPreview}
          alt="User avatar"
          style={{ width: "32px", height: "32px", borderRadius: "50%" }}
        />
      );
    }

    return (
      <span style={{ fontSize: "20px" }}>
        {user?.role === "admin" ? "👑" : user?.role === "staff" ? "👷" : "🐰"}
      </span>
    );
  };

  // ฟังก์ชันแสดง role ภาษาไทย
  const getRoleDisplay = (role) => {
    switch (role) {
      case "admin":
        return "ผู้ดูแลระบบ";
      case "staff":
        return "พนักงาน";
      default:
        return "ผู้ใช้งาน";
    }
  };

  return (
    <header className="shared-header">
      <div className="logo">
        <div className="cat-icon">
          <img src="/Homey-Pats.png" alt="Logo" className="cat-image" />
        </div>
        <span className="logo-text">Homey Pets</span>
      </div>

      <div className="user-profile" ref={menuRef}>
        {user ? (
          <div className="user-profile-wrapper">
            {/* 🔔 Notification Bell */}
            <NotificationBell />
            
            <button
              className="profile-button"
              onClick={toggleMenu}
            >
              {renderAvatar()}
              <span className="user-name">
                {user.displayName || user.username || user.name || "User"}
              </span>
              <span className="dropdown-arrow">▼</span>
            </button>

            {showMenu && (
              <div className="user-dropdown-menu">
                <div className="dropdown-header">
                  <div className="dropdown-user-info">
                    {avatarPreview && (
                      <img
                        src={avatarPreview}
                        alt="User avatar"
                        className="dropdown-avatar"
                      />
                    )}
                    <span>{user.displayName || user.username || user.name}</span>
                  </div>
                  <div className="user-role">
                    {getRoleDisplay(user.role)}
                  </div>
                </div>

                {/* Admin Dashboard Button */}
                {user.role === "admin" && (
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      navigate("/admin/dashboard");
                      setShowMenu(false);
                    }}
                  >
                    👑 แดชบอร์ดแอดมิน
                  </button>
                )}

                {/* Staff Dashboard Button */}
                {user.role === "staff" && (
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      navigate("/staff/dashboard");
                      setShowMenu(false);
                    }}
                  >
                    👷 แดชบอร์ดพนักงาน
                  </button>
                )}

                <button
                  className="dropdown-item"
                  onClick={() => {
                    navigate("/page/edit-profile");
                    setShowMenu(false);
                  }}
                >
                  ✏️ แก้ไขโปรไฟล์
                </button>
                {user && user.role === 'user' && (
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      navigate("/page/pet-history");
                      setShowMenu(false);
                    }}
                  >
                    🐶 ประวัติสัตว์เลี้ยง
                  </button>
                )}
                <button
                  className="dropdown-Pethistory"
                  onClick={handleLogout}
                >&nbsp; &nbsp;🚪 ออกจากระบบ&nbsp; </button>
              </div>
            )}
          </div>
        ) : (
          <button className="login-btn">
            <Link to="/page/login" className="login-button">
              🐰 เข้าสู่ระบบ
            </Link>
          </button>
        )}
      </div>
    </header>
  );
}

export default SharedHeader;