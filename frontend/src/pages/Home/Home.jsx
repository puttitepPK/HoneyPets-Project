import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import SharedHeader from "../../components/SharedHeader";
import { customerReviews } from "../../constants/reviews";
import "./Home.css";

function Home() {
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
    alert("Logged out successfully!");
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
        {user?.role === "admin" ? "👑" : "🐰"}
      </span>
    );
  };

  return (
    <div className="home-container">
      {/* Decorative Floating Shapes */}
      <div className="floating-shapes">
        <div className="shape circle"></div>
        <div className="shape square"></div>
        <div className="shape triangle"></div>
        <div className="shape circle"></div>
        <div className="shape square"></div>
        <div className="shape triangle"></div>
      </div>

      {/* Header */}
      <SharedHeader /> {/* ดึงมาใช้ทีเดียวทั้งหมด แก้ที่ SharedHeader */}
      {/* <header className="header">
        <div className="logo">
          <div className="cat-icon">
            <img src="./public/Homey-Pats.png" alt="" className="cat-image" />
          </div>
          <span className="logo-text">Homey Pets</span>
        </div>

        <div className="user-profile" ref={menuRef}>
          {user ? (
            <div style={{ position: "relative" }}>
              <button
                className="login-btn"
                onClick={toggleMenu}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 15px",
                  backgroundColor: "#f0f0f0",
                  borderRadius: "20px",
                  cursor: "pointer",
                }}
              >
                {renderAvatar()}
                <span style={{ fontWeight: "500", color: "#333" }}>
                  {user.displayName || user.username || user.name || "User"}
                </span>
                <span style={{ fontSize: "12px", color: "#666" }}>▼</span>
              </button>

              {showMenu && (
                <div
                  className="user-dropdown-menu"
                  style={{
                    position: "absolute",
                    top: "calc(100% + 5px)",
                    right: "0",
                    backgroundColor: "white",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                    minWidth: "200px",
                    zIndex: 1000,
                    animation: "slideDown 0.2s ease-out",
                  }}
                >
                  <div
                    style={{
                      padding: "12px 16px",
                      borderBottom: "1px solid #eee",
                    }}
                  >
                    <div
                      style={{
                        fontWeight: "600",
                        marginBottom: "4px",
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      {avatarPreview && (
                        <img
                          src={avatarPreview}
                          alt="User avatar"
                          style={{ width: "40px", height: "40px", borderRadius: "50%" }}
                        />
                      )}
                      <span>{user.displayName || user.username || user.name}</span>
                    </div>
                    <div style={{ fontSize: "12px", color: "#666" }}>
                      {user.role === "admin" ? "ผู้ดูแลระบบ" : "ผู้ใช้งาน"}
                    </div>
                  </div>

                  {user.role === "admin" && (
                    <button
                      onClick={() => {
                        navigate("/admin/dashboard");
                        setShowMenu(false);
                      }}
                      style={{
                        width: "100%",
                        padding: "12px 16px",
                        textAlign: "left",
                        border: "none",
                        background: "none",
                        cursor: "pointer",
                        fontSize: "14px",
                        transition: "background 0.2s",
                      }}
                      onMouseEnter={(e) =>
                        (e.target.style.backgroundColor = "#f5f5f5")
                      }
                      onMouseLeave={(e) =>
                        (e.target.style.backgroundColor = "transparent")
                      }
                    >
                      👑 แดชบอร์ดแอดมิน
                    </button>
                  )}

                  <button
                    onClick={() => {
                      navigate("/page/edit-profile");
                      setShowMenu(false);
                    }}
                    style={{
                      width: "100%",
                      padding: "12px 16px",
                      textAlign: "left",
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                      fontSize: "14px",
                      transition: "background 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.target.style.backgroundColor = "#f5f5f5")
                    }
                    onMouseLeave={(e) =>
                      (e.target.style.backgroundColor = "transparent")
                    }
                  >
                    ✏️ แก้ไขโปรไฟล์
                  </button>

                  <button
                    onClick={handleLogout}
                    style={{
                      width: "100%",
                      padding: "12px 16px",
                      textAlign: "left",
                      border: "none",
                      background: "none",
                      cursor: "pointer",
                      fontSize: "14px",
                      color: "#d32f2f",
                      borderTop: "1px solid #eee",
                      transition: "background 0.2s",
                    }}
                    onMouseEnter={(e) =>
                      (e.target.style.backgroundColor = "#ffebee")
                    }
                    onMouseLeave={(e) =>
                      (e.target.style.backgroundColor = "transparent")
                    }
                  >
                    🚪 ออกจากระบบ
                  </button>
                </div>
              )}
            </div>
          ) : (
            <span>
              <button className="login-btn">
                <Link to="/page/login" className="login-button">
                  🐰 เข้าสู่ระบบ
                </Link>
              </button>
            </span>
          )}
        </div>
      </header> */}

      {/* Hero Cat Section */} 
      <div className="hero-cat">
        <nav className="navigation">
          <a href="#" className="nav-item active">
            หน้าแรก
          </a>
          <a href="/page/grooming-service" className="nav-item">
            อาบน้ำ ตัดขน
          </a>
          <a href="/page/pet-boarding" className="nav-item">
            รับฝากสัตว์เลี้ยง
          </a>
          <a href="/page/about-contact" className="nav-item">
            เกี่ยวกับเรา
          </a>
          {(!user || user.role === 'user') && (
            <div className="tooltip-container">
              <a href={user ? "/page/your-pets" : "/page/login"} className="nav-item">
                สัตว์เลี้ยงของคุณ
              </a>
              {!user && (
                <div className="tooltip">
                  กรุณาเข้าสู่ระบบเพื่อดูข้อมูลสัตว์เลี้ยงของคุณ
                </div>
              )}
            </div>
          )}
        </nav>
      </div>
      {/* Main Banner */}
      <div className="main-banner">
        
      </div>

      {/* Main Services Section */}
      <section className="main-services">
        <div className="container">
          <h2 className="section-title">บริการหลักของเรา</h2>
          <div className="services-grid">
            <div className="service-card">
              <div className="service-icon">🏨</div>
              <h3>รับฝากสัตว์เลี้ยง</h3>
              <p>ปลอดภัยด้วยกล้อง CCTV 24 ชั่วโมง</p>
            </div>
            <div className="service-card">
              <div className="service-icon">🛁</div>
              <h3>อาบน้ำ ตัดขน</h3>
              <p>บริการทำความสะอาดแบบมืออาชีพ</p>
            </div>
            <div className="service-card">
              <div className="service-icon">💉</div>
              <h3>วัคซีนและตรวจสุขภาพ</h3>
              <p>ดูแลสุขภาพสัตว์เลี้ยงอย่างครบถ้วน</p>
            </div>
            <div className="service-card">
              <div className="service-icon">🎮</div>
              <h3>กิจกรรมและสนุกสนาน</h3>
              <p>พื้นที่กว้างขวางพร้อมกิจกรรมสนุกๆ</p>
            </div>
          </div>
        </div>
      </section>

      {/* Why Choose Us Section */}
      <section className="why-choose-us">
        <div className="container">
          <h2 className="section-title">ทำไมต้องเลือกเรา</h2>
          <div className="features-grid">
            <div className="feature-item">
              <div className="feature-icon">✅</div>
              <div className="feature-content">
                <h3>ทีมงานมืออาชีพที่รักสัตว์</h3>
                <p>ทีมงานของเราประกอบด้วยผู้เชี่ยวชาญที่รักและเข้าใจสัตว์เลี้ยง</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">✅</div>
              <div className="feature-content">
                <h3>สิ่งอำนวยความสะดวกปลอดภัยและมาตรฐานสูง</h3>
                <p>สถานที่ของเรามีมาตรฐานความปลอดภัยสูงสุด</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">✅</div>
              <div className="feature-content">
                <h3>กล้อง CCTV 24 ชั่วโมง</h3>
                <p>เฝ้าระวังสัตว์เลี้ยงของคุณตลอด 24 ชั่วโมง</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">✅</div>
              <div className="feature-content">
                <h3>แยกพื้นที่ตามขนาด</h3>
                <p>พื้นที่แยกตามขนาดสัตว์เลี้ยงเพื่อความเหมาะสม</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">✅</div>
              <div className="feature-content">
                <h3>รายงานสถานะสัตว์เลี้ยงรายวัน</h3>
                <p>ส่งรายงานภาพและสถานะสัตว์เลี้ยงทุกวัน</p>
              </div>
            </div>
            <div className="feature-item">
              <div className="feature-icon">✅</div>
              <div className="feature-content">
                <h3>ราคามาตรฐานและโปร่งใส</h3>
                <p>ราคาคงที่ ไม่มีค่าใช้จ่ายแอบแฝง</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="statistics">
        <div className="container">
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-icon">🐾</div>
              <div className="stat-number">500+</div>
              <div className="stat-label">ครอบครัวที่ไว้วางใจเรา</div>
            </div>
            <div className="stat-item">
              <div className="stat-icon">⭐</div>
              <div className="stat-number">4.9/5</div>
              <div className="stat-label">คะแนนรีวิว</div>
            </div>
            <div className="stat-item">
              <div className="stat-icon">🏆</div>
              <div className="stat-number">3</div>
              <div className="stat-label">ปีประสบการณ์</div>
            </div>
            <div className="stat-item">
              <div className="stat-icon">📸</div>
              <div className="stat-number">100%</div>
              <div className="stat-label">รายงานสถานะรายวัน</div>
            </div>
          </div>
        </div>
      </section>

      {/* Photo Gallery Section */}
      <section className="photo-gallery">
        <div className="container">
          <h2 className="section-title">แกลเลอรี่รูปภาพ</h2>
          <div className="gallery-grid">
            <div className="gallery-item">
              <img src="/home1.jpg" alt="Homey Pets Facility" />
              <div className="gallery-overlay">
                <h4>สิ่งอำนวยความสะดวก</h4>
                <p>สถานที่ปลอดภัยและทันสมัย</p>
              </div>
            </div>
            <div className="gallery-item">
              <img src="home2.webp" alt="Happy Pets" />
              <div className="gallery-overlay">
                <h4>สัตว์เลี้ยงของเรา</h4>
                <p>ดูแลด้วยความรักและเอาใจใส่</p>
              </div>
            </div>
            <div className="gallery-item">
              <img src="home3.jpg" alt="Pet Activities" />
              <div className="gallery-overlay">
                <h4>กิจกรรมสนุกสนาน</h4>
                <p>พื้นที่กว้างขวางสำหรับเล่น</p>
              </div>
            </div>
            <div className="gallery-item">
              <img src="/home4.webp" alt="Pet Rooms" />
              <div className="gallery-overlay">
                <h4>ห้องพักแยกตามขนาด</h4>
                <p>เหมาะสมกับทุกขนาดสัตว์เลี้ยง</p>
              </div>
            </div>
            <div className="gallery-item">
              <img src="/home5.jpg" alt="CCTV Monitoring" />
              <div className="gallery-overlay">
                <h4>ระบบ CCTV 24/7</h4>
                <p>เฝ้าระวังตลอดเวลา</p>
              </div>
            </div>
            <div className="gallery-item">
              <img src="/home6.jpg" alt="Grooming Services" />
              <div className="gallery-overlay">
                <h4>บริการอาบน้ำตัดขน</h4>
                <p>มืออาชีพดูแลความสะอาด</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Special Promotions Section */}
      <section className="promotions">
        <div className="container">
          <h2 className="section-title">โปรโมชั่นพิเศษ</h2>
          <div className="promotions-grid">
            <div className="promotion-card">
              <div className="promotion-icon">🎉</div>
              <h3>ลูกค้าใหม่</h3>
              <div className="promotion-discount">รับส่วนลด 10%</div>
              <p>สำหรับการใช้บริการครั้งแรก</p>
            </div>
            <div className="promotion-card">
              <div className="promotion-icon">💰</div>
              <h3>ฝากครบ 5 ครั้ง</h3>
              <div className="promotion-discount">ฟรี 1 คืน</div>
              <p>สะสมแต้มรับสิทธิพิเศษ</p>
            </div>
            <div className="promotion-card">
              <div className="promotion-icon">🎊</div>
              <h3>จองล่วงหน้า 7 วัน</h3>
              <div className="promotion-discount">ส่วนลด 15%</div>
              <p>วางแผนล่วงหน้าได้ราคาพิเศษ</p>
            </div>
          </div>
        </div>
      </section>

      {/* Booking Process Section */}
      <section className="booking-process">
        <div className="container">
          <h2 className="section-title">ขั้นตอนการจอง</h2>
          <div className="process-steps">
            <div className="process-step">
              <div className="step-number">1️⃣</div>
              <h3>เลือกวันที่และห้องพัก</h3>
              <p>เลือกวันที่ที่ต้องการและห้องพักที่เหมาะสม</p>
            </div>
            <div className="process-arrow">→</div>
            <div className="process-step">
              <div className="step-number">2️⃣</div>
              <h3>กรอกข้อมูลสัตว์เลี้ยง</h3>
              <p>ระบุรายละเอียดและข้อมูลสำคัญของสัตว์เลี้ยง</p>
            </div>
            <div className="process-arrow">→</div>
            <div className="process-step">
              <div className="step-number">3️⃣</div>
              <h3>เลือกบริการเพิ่มเติม</h3>
              <p>เลือกบริการอาบน้ำ ตัดขน หรือวัคซีน (ถ้ามี)</p>
            </div>
            <div className="process-arrow">→</div>
            <div className="process-step">
              <div className="step-number">4️⃣</div>
              <h3>ยืนยันและชำระเงิน</h3>
              <p>ตรวจสอบข้อมูลและชำระเงินเพื่อยืนยันการจอง</p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="faq">
        <div className="container">
          <h2 className="section-title">คำถามที่พบบ่อย</h2>
          <div className="faq-grid">
            <div className="faq-item">
              <h3>❓ สามารถมาเยี่ยมชมสถานที่ก่อนการฝากได้หรือไม่?</h3>
              <p>ได้ค่ะ คุณสามารถนัดหมายมาเยี่ยมชมสถานที่และทำความรู้จักกับทีมงานของเราได้ก่อนการตัดสินใจฝากสัตว์เลี้ยง</p>
            </div>
            <div className="faq-item">
              <h3>❓ มีกล้องให้ดูสัตว์เลี้ยงได้ตลอดเวลาหรือไม่?</h3>
              <p>มีค่ะ เรามีระบบ CCTV 24 ชั่วโมงที่คุณสามารถเข้าดูได้ผ่านแอปพลิเคชันหรือเว็บไซต์ของเรา</p>
            </div>
            <div className="faq-item">
              <h3>❓ สามารถยกเลิกการจองได้หรือไม่?</h3>
              <p>ได้ค่ะ แต่ต้องแจ้งล่วงหน้า 24 ชั่วโมง และจะได้รับเงินคืน 80% ของจำนวนที่ชำระแล้ว</p>
            </div>
            <div className="faq-item">
              <h3>❓ สัตว์เลี้ยงต้องได้รับวัคซีนครบหรือไม่?</h3>
              <p>แนะนำให้ได้รับวัคซีนพื้นฐานครบถ้วน แต่หากยังไม่ครบ เรามีบริการวัคซีนให้ภายในสถานที่</p>
            </div>
          </div>
        </div>
      </section>

      {/* Reviews Section */}
      <div className="home-reviews-section">
        <h2 className="reviews-title">รีวิวจากลูกค้า</h2>
        <div className="reviews-container">
          {customerReviews.map((review) => (
            <div key={review.id} className="review-card">
              <div className="review-header">
                <span className="review-avatar">{review.avatar}</span>
                <div className="review-info">
                  <h4>{review.name}</h4>
                  <p className="review-pet">{review.pet}</p>
                </div>
              </div>
              <div className="review-rating">
                {Array(review.rating).fill("⭐").join("")}
              </div>
              <p className="review-text">{review.text}</p>
            </div>
          ))}
        </div>
      </div>

      

      {/* Trust Badges Section */}
      <section className="trust-badges">
        <div className="container">
          <div className="badges-grid">
            <div className="badge-item">
              <div className="badge-icon">✅</div>
              <h4>ได้รับการรับรอง</h4>
              <p>มาตรฐานคุณภาพและความปลอดภัย</p>
            </div>
            <div className="badge-item">
              <div className="badge-icon">✅</div>
              <h4>ได้รับอนุญาต</h4>
              <p>ใบอนุญาตประกอบธุรกิจครบถ้วน</p>
            </div>
            <div className="badge-item">
              <div className="badge-icon">✅</div>
              <h4>สัตวแพทย์ประจำสถาน</h4>
              <p>บริการดูแลสุขภาพสัตว์เลี้ยง 24/7</p>
            </div>
            <div className="badge-item">
              <div className="badge-icon">✅</div>
              <h4>ประกันภัยครอบคลุม</h4>
              <p>ความคุ้มครองที่ครอบคลุมและครบถ้วน</p>
            </div>
          </div>
        </div>
      </section>
      {/* CTA Section */}
      <section className="cta-section">
        <div className="container">
          <h2>พร้อมดูแลสัตว์เลี้ยงของคุณแล้วหรือยัง!</h2>
          <p>เริ่มต้นการจองวันนี้เพื่อให้สัตว์เลี้ยงของคุณได้รับการดูแลที่ดีที่สุด</p>
          <div className="cta-buttons">
            <button className="cta-button primary">จองเลย</button>
            <button className="cta-button secondary">ติดต่อเรา</button>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;