import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import SharedHeader from "../../components/SharedHeader";
import ReviewSection from "../../components/Reviews/ReviewSection";
import "./GroomingService.css";

function GroomingService() {
  const [selectedCategory, setSelectedCategory] = useState("cat");
  const [groomingServiceId, setGroomingServiceId] = useState(null);
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    const fetchGroomingServiceId = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/services?category=grooming');
        const data = await response.json();
        if (data.success && data.data.services.length > 0) {
          setGroomingServiceId(data.data.services[0]._id);
        }
      } catch (error) {
        console.error('Error fetching grooming service:', error);
      }
    };
    fetchGroomingServiceId();
  }, []);

  // ข้อมูลบริการอาบน้ำ-ตัดขน
  const groomingServices = {
    cat: [
      {
        id: 1,
        title: "ค่าบริการอาบน้ำ-ตัดขน",
        image: "🐱",
        prices: {
          นัดหมาย: { small: "380 - 450", medium: "500 - 600" },
          ยอมรับ: { small: "500 - 650", medium: "700 - 900" },
          "ยอมรับ + ตัดขน": { small: "650 - 800", medium: "900 - 1,200" }
        },
        details: [
          "บริการเสริม (เลือกได้)",
          "- ถอนขน, กำจัดสารพิษ, แปรงฟันพิเศษ",
          "/ แต่งเล็บพิเศษ"
        ],
        duration: "ระยะเวลา 60 - 90 นาที"
      },
      {
        id: 2,
        title: "ค่าบริการอาบน้ำ-ตัดขน",
        image: "🐱",
        prices: {
          นัดหมาย: { small: "380 - 450", medium: "500 - 600" },
          ยอมรับ: { small: "500 - 650", medium: "700 - 900" },
          "ยอมรับ + ตัดขน": { small: "650 - 800", medium: "900 - 1,200" }
        },
        details: [
          "บริการเสริม (เลือกได้)",
          "- ถอนขน, กำจัดสารพิษ, แปรงฟันพิเศษ",
          "/ แต่งเล็บพิเศษ"
        ],
        duration: "ระยะเวลา 60 - 90 นาที"
      },
      {
        id: 3,
        title: "ค่าบริการอาบน้ำ-ตัดขน",
        image: "🐱",
        prices: {
          นัดหมาย: { small: "380 - 450", medium: "500 - 600" },
          ยอมรับ: { small: "500 - 650", medium: "700 - 900" },
          "ยอมรับ + ตัดขน": { small: "650 - 800", medium: "900 - 1,200" }
        },
        details: [
          "บริการเสริม (เลือกได้)",
          "- ถอนขน, กำจัดสารพิษ, แปรงฟันพิเศษ",
          "/ แต่งเล็บพิเศษ"
        ],
        duration: "ระยะเวลา 60 - 90 นาที"
      }
    ],
    dog: [
      {
        id: 4,
        title: "ค่าบริการอาบน้ำ-ตัดขน",
        image: "🐕",
        prices: {
          "ไซส์ S": { small: "550 - 650", medium: "650 - 800" },
          "ไซส์ M": { small: "700 - 850", medium: "850 - 1,000" },
          "ไซส์ L": { small: "900 - 1,050", medium: "1,050 - 1,200" }
        },
        details: [
          "บริการเสริม (เลือกได้)",
          "- ถอนขน, กำจัดสารพิษ, แปรงฟันพิเศษ",
          "/ แต่งเล็บพิเศษ"
        ],
        duration: "ระยะเวลา 90 - 120 นาที"
      },
      {
        id: 5,
        title: "ค่าบริการอาบน้ำ-ตัดขน",
        image: "🐕",
        prices: {
          "ไซส์ S": { small: "550 - 650", medium: "650 - 800" },
          "ไซส์ M": { small: "700 - 850", medium: "850 - 1,000" },
          "ไซส์ L": { small: "900 - 1,050", medium: "1,050 - 1,200" }
        },
        details: [
          "บริการเสริม (เลือกได้)",
          "- ถอนขน, กำจัดสารพิษ, แปรงฟันพิเศษ",
          "/ แต่งเล็บพิเศษ"
        ],
        duration: "ระยะเวลา 90 - 120 นาที"
      },
      {
        id: 6,
        title: "ค่าบริการอาบน้ำ-ตัดขน",
        image: "🐕",
        prices: {
          "ไซส์ S": { small: "550 - 650", medium: "650 - 800" },
          "ไซส์ M": { small: "700 - 850", medium: "850 - 1,000" },
          "ไซส์ L": { small: "900 - 1,050", medium: "1,050 - 1,200" }
        },
        details: [
          "บริการเสริม (เลือกได้)",
          "- ถอนขน, กำจัดสารพิษ, แปรงฟันพิเศษ",
          "/ แต่งเล็บพิเศษ"
        ],
        duration: "ระยะเวลา 90 - 120 นาที"
      }
    ]
  };

  // รูปภาพโปรโมชั่น
  const promotionImages = [
    "https://static.wixstatic.com/media/2cc7a8_535ba26044854a65958b00f6af34677c~mv2.jpg/v1/fill/w_568,h_376,al_c,q_80,usm_0.66_1.00_0.01,enc_avif,quality_auto/2cc7a8_535ba26044854a65958b00f6af34677c~mv2.jpg",
    "https://images.unsplash.com/photo-1548681528-6a5c45b66b42?w=400",
    "https://images.unsplash.com/photo-1623387641168-d9803ddd3f35?w=400",
    "https://www.xinhuathai.com/wp-content/uploads/2024/02/7507fc8a87b444b69dfa21c7b448c481.jpg",
    "https://du2j4cfd2qo0k.cloudfront.net/5854f92a_70d7_4207_a8a5_2fb9aee2775a_22159d8c00.png",
    "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=400"
  ];

  return (
    <div className="grooming-container">
      <SharedHeader />

      {/* Navigation */}
      <div className="hero-cat">
        <nav className="navigation">
          <a href="/home" className="nav-item">หน้าแรก</a>
          <a href="#" className="nav-item active">อาบน้ำ ตัดขน</a>
          <a href="/page/pet-boarding" className="nav-item">รับฝากสัตว์เลี้ยง</a>
          <a href="/page/about-contact" className="nav-item">เกี่ยวกับเรา</a>
          {(!user || (user.role !== 'admin' && user.role !== 'staff')) && (
            <a href="/page/your-pets" className="nav-item">
              สัตว์เลี้ยงของคุณ
            </a>
          )}
        </nav>
      </div>

      {/* Hero Banner */}
      <div className="grooming-hero">
      </div>

      {/* Main Content */}
      <div className="grooming-content">
        
        <h3 className="section-subtitle">ค่าบริการอาบน้ำตัดขน สุนัข และแมว</h3>
        <p className="section-description">
          เรามายังบริการอาบน้ำตัดขน พลัส แมว โดยผู้เชี่ยวชาญที่มีประสบการณ์ด้านการดูแลสัตว์เลี้ยงโดยเฉพาะ พลอยถ่ายหนักๆก็เจ็บนิดเดียว
          ด้วยการทำงาน ที่มีประสิทธิภาพในสถานที่ สะอาด และได้รับมาตรฐาน เพื่อความปลอดภัยของสัตว์เลี้ยง ระยะเวลา น้อยกว่าชั่วโมง สัตว์เลี้ยง
          ด้วยสายการดูแลระดับพรีเมียมจากค่ายดูแล คัดสรรให้ใช้ได้ โดนใจ ไม่มีใช้ รีเซอร์วอล์กอนในร้านตัวจริงอีกด้วย
        </p>

        {/* Category Tabs */}
        <div className="category-tabs">
          <button 
            className={`tab ${selectedCategory === "cat" ? "active" : ""}`}
            onClick={() => setSelectedCategory("cat")}
          >
            เรทราคาบริการสำหรับแมว 🐱
          </button>
          <button 
            className={`tab ${selectedCategory === "dog" ? "active" : ""}`}
            onClick={() => setSelectedCategory("dog")}
          >
            เรทราคาบริการสำหรับสุนัข 🐕
          </button>
        </div>

        {/* Service Cards */}
        <div className="service-cards">
          {groomingServices[selectedCategory].map((service) => (
            <div key={service.id} className="service-card">
              <div className="card-header">
                <div className="pet-icon">{service.image}</div>
                <h3>{service.title}</h3>
              </div>
              <div className="price-table">
                <div className="price-header">
                  <span>น้ำหนัก</span>
                  <span>ยอมรับ</span>
                  <span>ยอมรับ<br/>+ ตัดขน</span>
                </div>
                {Object.entries(service.prices).map(([weight, prices]) => (
                  <div key={weight} className="price-row">
                    <span className="weight">{weight}</span>
                    <span className="price">{prices.small}</span>
                    <span className="price">{prices.medium}</span>
                  </div>
                ))}
              </div>
              <div className="card-details">
                {service.details.map((detail, idx) => (
                  <p key={idx}>{detail}</p>
                ))}
              </div>
              <p className="duration">{service.duration}</p>
            </div>
          ))}
        </div>

        {/* Promotion Section */}
        <div className="promotion-section">
          <h2 className="promotion-title">โปรโมชั่นจัดสรรห้องทุกรายละเอียด</h2>
          <div className="promotion-gallery">
            {promotionImages.map((img, idx) => (
              <div key={idx} className="promotion-item">
                <img src={img} alt={`Promotion ${idx + 1}`} />
              </div>
            ))}
          </div>
        </div>

        <div className="contact-section">
          <h2>ติดต่อทีม Homey Pets</h2>
          <p className="contact-subtitle">พร้อมดูแลทุกคำถามเกี่ยวกับการอาบน้ำและตัดขน</p>
          <div className="contact-grid">
            <div className="contact-card">
              <div className="contact-icon">📞</div>
              <h4>โทรศัพท์</h4>
              <p>02-123-4567</p>
              <p>089-456-7890</p>
            </div>
            <div className="contact-card">
              <div className="contact-icon">📧</div>
              <h4>อีเมล</h4>
              <p>homeypets@contact.com</p>
              <p>info@homeypets.co.th</p>
              <span className="contact-note">ตอบกลับภายใน 24 ชั่วโมง</span>
            </div>
            <div className="contact-card">
              <div className="contact-icon">📍</div>
              <h4>ที่ตั้ง</h4>
              <p>เลขที่ 123 ถนนสุขุมวิท</p>
              <p>คลองเตย แขวงคลองเตย กรุงเทพฯ</p>
            </div>
          </div>
          <div className="contact-details">
            <div className="contact-hours">
              <span className="contact-icon">🕘</span>
              <div>
                <h4>เวลาทำการ</h4>
                <p>จันทร์-ศุกร์ 9:00-18:00 น.</p>
              </div>
            </div>
            <div className="contact-socials">
              <h4>ติดตามเรา</h4>
              <div className="social-list">
                <p>Facebook: Homey Pets</p>
                <p>Line: @homeypets</p>
                <p>Instagram: @homey.pets</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {groomingServiceId && <ReviewSection serviceId={groomingServiceId} />}
    </div>
  );
}

export default GroomingService;