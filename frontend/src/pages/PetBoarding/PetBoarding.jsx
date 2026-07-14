import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import SharedHeader from "../../components/SharedHeader";
import ReviewSection from "../../components/Reviews/ReviewSection";
import "./PetBoarding.css";

function PetBoarding() {
  const [selectedPetType, setSelectedPetType] = useState("cat");
  const [boardingServiceId, setBoardingServiceId] = useState(null);
  const user = JSON.parse(localStorage.getItem('user'));

  useEffect(() => {
    const fetchBoardingServiceId = async () => {
      try {
        const response = await fetch('http://localhost:3000/api/services?category=grooming');
        const data = await response.json();
        console.log('Shared service response:', data);
        if (data.success && data.data.services.length > 0) {
          const serviceId = data.data.services[0]._id;
          console.log('Shared service ID:', serviceId);
          setBoardingServiceId(serviceId);
        } else {
          console.warn('No shared grooming service found. Available categories might be different.');
        }
      } catch (error) {
        console.error('Error fetching shared service:', error);
      }
    };
    fetchBoardingServiceId();
  }, []);

  // บริการรับฝาก
  const boardingPackages = {
    cat: [
      {
        id: 1,
        title: "ค่าบริการรับฝากแมว",
        subtitle: "Standard Room",
        image: "🐱",
        prices: {
          "1 วัน": "150 - 200",
          "3 วัน": "400 - 550",
          "7 วัน": "900 - 1,200",
          "15 วัน": "1,800 - 2,400",
          "30 วัน": "3,500 - 4,500"
        },
        features: [
          "ห้องปรับอากาศ",
          "อาหาร 2 มื้อ/วัน",
          "ทำความสะอาดทุกวัน",
          "รายงานสุขภาพ"
        ]
      },
      {
        id: 2,
        title: "ค่าบริการรับฝากแมว",
        subtitle: "Deluxe Room",
        image: "🐱",
        prices: {
          "1 วัน": "250 - 300",
          "3 วัน": "700 - 850",
          "7 วัน": "1,500 - 1,900",
          "15 วัน": "3,000 - 3,800",
          "30 วัน": "5,500 - 7,000"
        },
        features: [
          "ห้องปรับอากาศขนาดใหญ่",
          "อาหาร 3 มื้อ/วัน",
          "พื้นที่เล่นส่วนตัว",
          "ตรวจสุขภาพทุกวัน",
          "รูปถ่ายรายวัน"
        ]
      },
      {
        id: 3,
        title: "ค่าบริการรับฝากแมว",
        subtitle: "VIP Suite",
        image: "🐱",
        prices: {
          "1 วัน": "400 - 500",
          "3 วัน": "1,100 - 1,400",
          "7 วัน": "2,500 - 3,200",
          "15 วัน": "5,000 - 6,400",
          "30 วัน": "9,500 - 12,000"
        },
        features: [
          "ห้องสวีทพิเศษ",
          "อาหารพรีเมียม 3 มื้อ/วัน",
          "พื้นที่เล่นขนาดใหญ่",
          "สัตวแพทย์ดูแล 24 ชม.",
          "วิดีโอคอลทุกวัน",
          "บริการอาบน้ำฟรี"
        ]
      }
    ],
    dog: [
      {
        id: 4,
        title: "ค่าบริการรับฝากสุนัข",
        subtitle: "Standard Room (ขนาดเล็ก)",
        image: "🐕",
        prices: {
          "1 วัน": "200 - 250",
          "3 วัน": "550 - 700",
          "7 วัน": "1,200 - 1,500",
          "15 วัน": "2,400 - 3,000",
          "30 วัน": "4,500 - 5,800"
        },
        features: [
          "ห้องปรับอากาศ",
          "อาหาร 2 มื้อ/วัน",
          "พื้นที่ออกกำลังกาย",
          "รายงานสุขภาพ"
        ]
      },
      {
        id: 5,
        title: "ค่าบริการรับฝากสุนัข",
        subtitle: "Deluxe Room (ขนาดกลาง)",
        image: "🐕",
        prices: {
          "1 วัน": "300 - 400",
          "3 วัน": "850 - 1,100",
          "7 วัน": "1,900 - 2,500",
          "15 วัน": "3,800 - 5,000",
          "30 วัน": "7,000 - 9,500"
        },
        features: [
          "ห้องปรับอากาศขนาดใหญ่",
          "อาหาร 3 มื้อ/วัน",
          "เดินเล่นทุกวัน",
          "ตรวจสุขภาพทุกวัน",
          "รูปถ่ายรายวัน"
        ]
      },
      {
        id: 6,
        title: "ค่าบริการรับฝากสุนัข",
        subtitle: "VIP Suite (ขนาดใหญ่)",
        image: "🐕",
        prices: {
          "1 วัน": "500 - 650",
          "3 วัน": "1,400 - 1,850",
          "7 วัน": "3,200 - 4,200",
          "15 วัน": "6,400 - 8,400",
          "30 วัน": "12,000 - 16,000"
        },
        features: [
          "ห้องสวีทพิเศษ",
          "อาหารพรีเมียม 3 มื้อ/วัน",
          "สนามเล่นส่วนตัว",
          "สัตวแพทย์ดูแล 24 ชม.",
          "วิดีโอคอลทุกวัน",
          "บริการอาบน้ำฟรี",
          "ฝึกพื้นฐาน"
        ]
      }
    ]
  };

  // บริการเสริม
  const additionalServices = [
    {
      icon: "🛁",
      title: "บริการอาบน้ำ",
      price: "250 - 500 บาท"
    },
    {
      icon: "✂️",
      title: "ตัดขน/แต่งขน",
      price: "300 - 800 บาท"
    },
    {
      icon: "💊",
      title: "ให้ยาตามแพทย์",
      price: "100 บาท/ครั้ง"
    },
    {
      icon: "🩺",
      title: "ตรวจสุขภาพพิเศษ",
      price: "500 - 1,000 บาท"
    }
  ];

  // รูปภาพห้องพัก
  const roomGallery = [
    "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=400",
    "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=400",
    "https://images.unsplash.com/photo-1560807707-8cc77767d783?w=400",
    "https://images.unsplash.com/photo-1581888227599-779811939961?w=400",
    "https://images.unsplash.com/photo-1574158622682-e40e69881006?w=400",
    "https://images.unsplash.com/photo-1592194996308-7b43878e84a6?w=400"
  ];

  return (
    <div className="boarding-container">
      <SharedHeader />

      {/* Navigation */}
      <div className="hero-cat">
        <nav className="navigation">
          <a href="/home" className="nav-item">หน้าแรก</a>
          <a href="/page/grooming-service" className="nav-item">อาบน้ำ ตัดขน</a>
          <a href="#" className="nav-item active">รับฝากสัตว์เลี้ยง</a>
          <a href="/page/about-contact" className="nav-item">เกี่ยวกับเรา</a>
          {(!user || (user.role !== 'admin' && user.role !== 'staff')) && (
            <a href="/page/your-pets" className="nav-item">
              สัตว์เลี้ยงของคุณ
            </a>
          )}
        </nav>
      </div>

      {/* Hero Banner */}
      <div className="boarding-hero">
      </div>

      {/* Main Content */}
      <div className="boarding-content">
        
        <h3 className="section-subtitle">บริการรับฝากสัตว์เลี้ยง สุนัข และแมว</h3>
        <p className="section-description">
          เรามีบริการรับฝากสัตว์เลี้ยงแบบครบวงจร ด้วยห้องพักหลากหลายรูปแบบ ตั้งแต่ห้องแบบ Standard ไปจนถึง VIP Suite 
          พร้อมทีมงานผู้เชี่ยวชาญคอยดูแลน้องๆ ให้อาหาร ออกกำลังกาย และรายงานสุขภาพให้คุณทราบทุกวัน 
          เพื่อให้คุณสบายใจได้ว่าสัตว์เลี้ยงของคุณจะได้รับความรักและการดูแลที่ดีที่สุด
        </p>

        {/* Pet Type Selector */}
        <div className="pet-type-selector">
          <h3 className="selector-title">เลือกประเภทสัตว์เลี้ยง</h3>
          <div className="pet-type-buttons">
            <button 
              className={`pet-type-btn ${selectedPetType === "cat" ? "active" : ""}`}
              onClick={() => setSelectedPetType("cat")}
            >
              แมว 🐱
            </button>
            <button 
              className={`pet-type-btn ${selectedPetType === "dog" ? "active" : ""}`}
              onClick={() => setSelectedPetType("dog")}
            >
              สุนัข 🐕
            </button>
          </div>
        </div>

        {/* Boarding Packages */}
        <div className="boarding-packages">
          {boardingPackages[selectedPetType].map((pkg) => (
            <div key={pkg.id} className="package-card">
              <div className="package-header">
                <div className="pet-icon">{pkg.image}</div>
                <div className="package-title-group">
                  <h3>{pkg.title}</h3>
                  <p className="package-subtitle">{pkg.subtitle}</p>
                </div>
              </div>

              <div className="price-table">
                <div className="price-header">
                  <div>ระยะเวลา</div>
                  <div>ราคา (บาท)</div>
                </div>
                {Object.entries(pkg.prices).map(([duration, price]) => (
                  <div key={duration} className="price-row">
                    <div className="duration">{duration}</div>
                    <div className="price">{price}</div>
                  </div>
                ))}
              </div>

              <div className="package-features">
                <h4>สิ่งที่รวมในแพ็กเกจ:</h4>
                <ul>
                  {pkg.features.map((feature, idx) => (
                    <li key={idx}>
                      <span className="check-icon">✓</span>
                      {feature}
                    </li>
                  ))}
                </ul>
              </div>

              <button className="book-button">จองเลย</button>
            </div>
          ))}
        </div>

        {/* Additional Services */}
        <div className="additional-services-section">
          <h3 className="services-title">บริการเสริม</h3>
          <div className="additional-services">
            {additionalServices.map((service, idx) => (
              <div key={idx} className="service-item">
                <div className="service-icon">{service.icon}</div>
                <h4>{service.title}</h4>
                <p className="service-price">{service.price}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Room Gallery */}
        <div className="room-gallery-section">
          <h3 className="gallery-title">ภาพบรรยากาศห้องพัก</h3>
          <div className="room-gallery">
            {roomGallery.map((img, idx) => (
              <div key={idx} className="room-gallery-item">
                <img src={img} alt={`Room ${idx + 1}`} />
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

      {boardingServiceId && <ReviewSection serviceId={boardingServiceId} />}
    </div>
  );
}

export default PetBoarding;