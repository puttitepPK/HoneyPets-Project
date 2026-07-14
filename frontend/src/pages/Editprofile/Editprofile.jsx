import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import "./Editprofile.css";
import SharedHeader from "../../components/SharedHeader";

function Editprofile() {
  const navigate = useNavigate();
  const menuRef = useRef(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(""); 
  const [showMenu, setShowMenu] = useState(false);

  const [formData, setFormData] = useState({
    username: "",
    displayName: "",
    email: "",
    firstName: "",
    lastName: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [originalData, setOriginalData] = useState({});
  const [selectedAvatar, setSelectedAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [currentAvatar, setCurrentAvatar] = useState("");
  const [originalAvatar, setOriginalAvatar] = useState("");
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [avatarLoadFailed, setAvatarLoadFailed] = useState(false);
  const avatarInputRef = useRef(null);
  const [user, setUser] = useState(null);

  useEffect(() => {
    if (!document.getElementById("dropdown-animation")) {
      const style = document.createElement("style");
      style.id = "dropdown-animation";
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

    const userData = localStorage.getItem("user");
    if (userData) {
      setUser(JSON.parse(userData));
    }
    fetchUserProfile();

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

  const fetchUserProfile = async () => {
    try {
      const token = localStorage.getItem("token");

      if (!token) {
        alert("กรุณาเข้าสู่ระบบก่อน");
        navigate("/page/login");
        return;
      }

      const response = await fetch(
        "http://localhost:3000/api/protect/profile",
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (response.ok && data.success) {
        const userData = data.data.user;
        const profileData = {
          username: userData.username || "",
          displayName: userData.displayName || userData.username || "",
          email: userData.email || "",
          firstName: userData.firstName || "",
          lastName: userData.lastName || "",
          phone: userData.phone || "",
          password: "",
          confirmPassword: "",
        };
        setFormData(profileData);
        setOriginalData(profileData);
        const normalizedAvatar = userData.avatar || "";
        setCurrentAvatar(normalizedAvatar);
        setOriginalAvatar(normalizedAvatar);
        setAvatarPreview("");
        setSelectedAvatar(null);
        setRemoveAvatar(false);
        setAvatarLoadFailed(false);
        setUser(userData);
      } else {
        setError(data.message || "ไม่สามารถโหลดข้อมูลโปรไฟล์ได้");
        if (response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          navigate("/page/login");
        }
      }
    } catch (err) {
      console.error("Error fetching profile:", err);
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อกับเซิร์ฟเวอร์");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setShowMenu(false);
    alert("ออกจากระบบสำเร็จ!");
    navigate("/page/login");
  };

  const toggleMenu = () => {
    setShowMenu(!showMenu);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    if (name !== "avatar") {
      setRemoveAvatar(false);
    }
    setError("");
    setSuccess("");
  };

  const handleAvatarButtonClick = () => {
    if (avatarInputRef.current) {
      avatarInputRef.current.click();
    }
  };

  const handleAvatarChange = (event) => {
    const file = event.target.files && event.target.files[0];

    if (!file) {
      return;
    }

    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setError("ไฟล์รูปต้องเป็น PNG, JPG หรือ WEBP เท่านั้น");
      if (avatarInputRef.current) {
        avatarInputRef.current.value = "";
      }
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("ไฟล์รูปโปรไฟล์ต้องมีขนาดไม่เกิน 5MB");
      if (avatarInputRef.current) {
        avatarInputRef.current.value = "";
      }
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result);
    };
    reader.readAsDataURL(file);

    setSelectedAvatar(file);
    setRemoveAvatar(false);
    setAvatarLoadFailed(false);
    setError("");
    setSuccess("");
  };

  const handleAvatarClear = () => {
    setSelectedAvatar(null);
    setAvatarPreview("");
    setCurrentAvatar("");
    setRemoveAvatar(true);
    setAvatarLoadFailed(false);
    if (avatarInputRef.current) {
      avatarInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (formData.password || formData.confirmPassword) {
      if (formData.password !== formData.confirmPassword) {
        setError("รหัสผ่านไม่ตรงกัน");
        return;
      }
      if (formData.password.length < 6) {
        setError("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
        return;
      }
    }

    if (formData.phone && !/^\d{10}$/.test(formData.phone)) {
      setError("เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก");
      return;
    }

    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setError("รูปแบบอีเมลไม่ถูกต้อง");
      return;
    }

    setSaving(true);

    try {
      const token = localStorage.getItem("token");

      const updateData = {};
      if (formData.username !== originalData.username)
        updateData.username = formData.username;
      if (formData.displayName !== originalData.displayName)
        updateData.displayName = formData.displayName;
      if (formData.email !== originalData.email)
        updateData.email = formData.email;
      if (formData.firstName !== originalData.firstName)
        updateData.firstName = formData.firstName;
      if (formData.lastName !== originalData.lastName)
        updateData.lastName = formData.lastName;
      if (formData.phone !== originalData.phone)
        updateData.phone = formData.phone;
      if (formData.password) updateData.password = formData.password;

      if (selectedAvatar) {
        updateData.avatar = "__new__";
      }

      if (removeAvatar) {
        updateData.avatar = null;
      }

      const hasUpdates = Object.keys(updateData).length > 0 || selectedAvatar;

      if (!hasUpdates) {
        setError("ไม่มีการเปลี่ยนแปลงข้อมูล");
        setSaving(false);
        return;
      }

      const payload = {
        ...updateData,
        ...(removeAvatar ? { removeAvatar: true } : {}),
      };

      const response = await fetch(
        "http://localhost:3000/api/protect/profile",
        {
          method: "PUT",
          headers: selectedAvatar
            ? {
                Authorization: `Bearer ${token}`,
              }
            : {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
          body: selectedAvatar
            ? (() => {
                const formDataPayload = new FormData();
                Object.entries(payload).forEach(([key, value]) => {
                  if (value !== undefined && value !== null && value !== "") {
                    formDataPayload.append(key, value);
                  }
                });
                formDataPayload.append("avatar", selectedAvatar);
                return formDataPayload;
              })()
            : JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (response.status === 202) {
        const params = new URLSearchParams();
        params.set("phone", data?.data?.phone || updateData.phone || "");
        params.set("expiresIn", data?.data?.expiresIn || "300");
        params.set(
          "pendingUpdate",
          encodeURIComponent(JSON.stringify(updateData))
        );

        navigate(`/page/verify-phone-otp?${params.toString()}`);
        return;
      }

      if (response.ok && data.success) {
        setSuccess(data.message || "อัพเดตโปรไฟล์สำเร็จ!");

        const updatedUser = data?.data?.user;
        if (updatedUser) {
          localStorage.setItem("user", JSON.stringify(updatedUser));

          const normalizedProfile = {
            username: updatedUser.username || "",
            displayName: updatedUser.displayName || updatedUser.username || "",
            email: updatedUser.email || "",
            firstName: updatedUser.firstName || "",
            lastName: updatedUser.lastName || "",
            phone: updatedUser.phone || "",
            password: "",
            confirmPassword: "",
          };

          setOriginalData(normalizedProfile);
          setFormData(normalizedProfile);
          setUser(updatedUser);
          const normalizedAvatar = updatedUser.avatar || "";
          setCurrentAvatar(normalizedAvatar);
          setOriginalAvatar(normalizedAvatar);
          setAvatarPreview("");
          setSelectedAvatar(null);
          setRemoveAvatar(false);
          setAvatarLoadFailed(false);
        }

        setTimeout(() => {
          navigate("/home");
        }, 2000);
      } else {
        setError(data.message || "ไม่สามารถอัพเดตโปรไฟล์ได้");
      }
    } catch (err) {
      console.error("Error updating profile:", err);
      setError("เกิดข้อผิดพลาดในการเชื่อมต่อกับเซิร์ฟเวอร์");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFormData({ ...originalData });
    setError("");
    setSuccess("");
    setSelectedAvatar(null);
    setAvatarPreview("");
    setCurrentAvatar(originalAvatar);
    setRemoveAvatar(false);
    setAvatarLoadFailed(false);
    navigate("/home");
  };

  if (loading) {
    return (
      <div className="editprofile-container">
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>กำลังโหลดข้อมูล...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="editprofile-container">
      <SharedHeader />
      
      <div className="hero-cat">
        <nav className="navigation">
          <a href="/home" className="nav-item">หน้าแรก</a>
          <a href="/page/grooming-service" className="nav-item">อาบน้ำ ตัดขน</a>
          <a href="/page/pet-boarding" className="nav-item">รับฝากสัตว์เลี้ยง</a>
          <a href="/page/about-contact" className="nav-item">เกี่ยวกับเรา</a>
          {(!user || user.role === 'user') && (
            <a href="/page/your-pets" className="nav-item">สัตว์เลี้ยงของคุณ</a>
          )}
        </nav>
      </div>

      <div className="edit-content">
        <div className="profile-card">
          <div className="profile-avatar">
            <input
              type="file"
              accept="image/png, image/jpeg, image/jpg, image/webp"
              ref={avatarInputRef}
              onChange={handleAvatarChange}
              style={{ display: "none" }}
            />
            <div
              className="avatar-circle"
              onClick={handleAvatarButtonClick}
              style={{ cursor: "pointer" }}
            >
              {avatarPreview || currentAvatar ? (
                !avatarLoadFailed ? (
                  <img
                    key={avatarPreview || currentAvatar}
                    src={avatarPreview || currentAvatar}
                    alt="Current avatar"
                    onError={() => {
                      console.error("Avatar image failed to load");
                      setAvatarLoadFailed(true);
                    }}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      borderRadius: "50%",
                    }}
                  />
                ) : (
                  <span style={{ fontSize: "60px" }}>👤</span>
                )
              ) : (
                <span style={{ fontSize: "60px" }}>👤</span>
              )}
              <div
                className={`avatar-overlay${
                  avatarPreview || currentAvatar ? " visible" : ""
                }`}
              >
                📷 คลิกเพื่ออัปโหลด
              </div>
            </div>
            <div className="avatar-text">
              <div className="avatar-title">
                {formData.displayName || "ชื่อ"}
              </div>
              <div className="avatar-subtitle">
                เบอร์โทร {formData.phone || "-"}
              </div>
              <div className="avatar-actions">
                <button
                  className="avatar-edit-btn"
                  type="button"
                  onClick={handleAvatarButtonClick}
                >
                  เปลี่ยนรูปโปรไฟล์
                </button>
                {(avatarPreview || currentAvatar) && (
                  <button
                    className="avatar-remove-btn"
                    type="button"
                    onClick={handleAvatarClear}
                  >
                    ลบรูปปัจจุบัน
                  </button>
                )}
              </div>
              {selectedAvatar && (
                <small className="avatar-hint">
                  ไฟล์: {selectedAvatar.name}
                </small>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-intro">
              <h2 className="form-title">ปรับแต่งโปรไฟล์ของคุณ</h2>
              <p className="form-subtitle">
                แบ่งหมวดหมู่ข้อมูลให้ชัดเจน เพื่อให้อัปเดตได้รวดเร็วและเป็นระเบียบ
              </p>
            </div>

            <div className="category-grid">
              <section className="category-card category-account">
                <div className="category-header">
                  <div className="category-icon">👤</div>
                  <div>
                    <h3 className="category-title">ข้อมูลบัญชีผู้ใช้</h3>
                    <p className="category-description">
                      จัดการชื่อผู้ใช้และอีเมลสำหรับการเข้าสู่ระบบ
                    </p>
                  </div>
                </div>
                <div className="category-body">
                  <div className="form-group">
                    <label className="form-label">
                      <span className="label-icon">🆔</span>
                      ชื่อผู้ใช้
                    </label>
                    <input
                      type="text"
                      name="username"
                      value={formData.displayName}
                      onChange={(e) => {
                        const value = e.target.value;
                        setFormData((prev) => ({
                          ...prev,
                          username: value.toLowerCase(),
                          displayName: value,
                        }));
                        setError("");
                        setSuccess("");
                      }}
                      placeholder="TestUser2"
                      className="form-input"
                      style={{ textTransform: "none" }}
                    />
                    <small className="form-hint">
                      ชื่อผู้ใช้สำหรับเข้าสู่ระบบ (แสดงตามที่คุณพิมพ์)
                    </small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      <span className="label-icon">📧</span>
                      อีเมล
                    </label>
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="testuser2@gmail.com"
                      className="form-input"
                    />
                  </div>
                </div>
              </section>

              <section className="category-card category-personal">
                <div className="category-header">
                  <div className="category-icon">🧑‍🤝‍🧑</div>
                  <div>
                    <h3 className="category-title">ข้อมูลส่วนตัว</h3>
                    <p className="category-description">
                      ชื่อจริงและนามสกุลที่จะแสดงในบริการของเรา
                    </p>
                  </div>
                </div>
                <div className="category-body">
                  <div className="form-row">
                    <div className="form-group">
                      <label className="form-label">
                        <span className="label-icon">📝</span>
                        ชื่อจริง
                      </label>
                      <input
                        type="text"
                        name="firstName"
                        value={formData.firstName}
                        onChange={handleChange}
                        placeholder="ชนะชัย"
                        className="form-input"
                      />
                    </div>

                    <div className="form-group">
                      <label className="form-label">
                        <span className="label-icon">📝</span>
                        นามสกุล
                      </label>
                      <input
                        type="text"
                        name="lastName"
                        value={formData.lastName}
                        onChange={handleChange}
                        placeholder="ชัยชนะ"
                        className="form-input"
                      />
                    </div>
                  </div>
                </div>
              </section>

              <section className="category-card category-contact">
                <div className="category-header">
                  <div className="category-icon">📱</div>
                  <div>
                    <h3 className="category-title">
                      เปลี่ยนเบอร์ติดต่อ
                      <span className="category-badge">OTP</span>
                    </h3>
                    <p className="category-description">
                      ป้อนเบอร์ใหม่เพื่อรับการแจ้งเตือนและยืนยันตัวตน
                    </p>
                  </div>
                </div>
                <div className="category-body">
                  <div className="form-group">
                    <label className="form-label">
                      <span className="label-icon">☎️</span>
                      เบอร์โทรศัพท์
                    </label>
                    <input
                      type="text"
                      name="phone"
                      value={formData.phone}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, "");
                        setFormData((prev) => ({
                          ...prev,
                          phone: value.slice(0, 10),
                        }));
                      }}
                      placeholder="0943253900"
                      className="form-input"
                      maxLength="10"
                    />
                    <small className="form-hint">
                      รองรับเฉพาะตัวเลข 10 หลัก และต้องยืนยันด้วย OTP เมื่อเปลี่ยนใหม่
                    </small>
                  </div>
                </div>
              </section>

              <section className="category-card category-security">
                <div className="category-header">
                  <div className="category-icon">🔒</div>
                  <div>
                    <h3 className="category-title">
                      ความปลอดภัยของบัญชี
                      <span className="category-badge badge-soft">ไม่บังคับ</span>
                    </h3>
                    <p className="category-description">
                      ตั้งรหัสผ่านใหม่เมื่อต้องการเพิ่มความปลอดภัย
                    </p>
                  </div>
                </div>
                <div className="category-body">
                  <div className="form-group">
                    <label className="form-label">
                      <span className="label-icon">🔐</span>
                      รหัสผ่านใหม่
                    </label>
                    <input
                      type="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      placeholder="ใส่รหัสผ่านใหม่ (ถ้าต้องการเปลี่ยน)"
                      className="form-input"
                    />
                    <small className="form-hint">
                      โปรดใส่รหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร
                    </small>
                  </div>

                  <div className="form-group">
                    <label className="form-label">
                      <span className="label-icon">✅</span>
                      ยืนยันรหัสผ่านใหม่
                    </label>
                    <input
                      type="password"
                      name="confirmPassword"
                      value={formData.confirmPassword}
                      onChange={handleChange}
                      placeholder="ยืนยันรหัสผ่านใหม่"
                      className="form-input"
                    />
                  </div>
                </div>
              </section>
            </div>

            {error && (
              <div className="message error-message">
                <span className="message-icon">⚠️</span>
                {error}
              </div>
            )}

            {success && (
              <div className="message success-message">
                <span className="message-icon">✅</span>
                {success}
              </div>
            )}

            <div className="form-actions">
              <button
                type="button"
                onClick={handleCancel}
                className="btn btn-cancel"
                disabled={saving}
              >
                ยกเลิก
              </button>
              <button type="submit" className="btn btn-save" disabled={saving}>
                {saving ? "กำลังบันทึก..." : "บันทึกการเปลี่ยนแปลง"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Editprofile;