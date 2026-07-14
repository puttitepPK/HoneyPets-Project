import React from "react";
import { Link } from "react-router-dom";
import SharedHeader from "../../components/SharedHeader";
import "./AboutContact.css";

function AboutContact() {
  const user = JSON.parse(localStorage.getItem('user'));

  const features = [
    {
      icon: "🏪",
      title: "สินค้ากว่า 1,000 รายการ",
      description: "ครบครันทุกความต้องการ"
    },
    {
      icon: "🚚",
      title: "บริการจัดส่งด่วนพิเศษ",
      description: "ส่งถึงบ้านคุณ"
    },
    {
      icon: "👍",
      title: "ชำระง่าย",
      description: "หลายช่องทาง"
    },
    {
      icon: "💰",
      title: "ส่วนลดพิเศษมากมาย",
      description: "โปรโมชั่นตลอดทั้งปี"
    }
  ];

  const roomTypes = [
    {
      image: "https://images.unsplash.com/photo-1560807707-8cc77767d783?w=400",
      title: "ห้องพักสงบสุข และน่ารัก"
    },
    {
      image: "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=400",
      title: "ห้องปรับอากาศ สบาย และสะอาด"
    },
    {
      image: "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?w=400",
      title: "ห้องพักสบายนุ่ม และปลอดภัย"
    }
  ];

  const statistics = [
    { number: "10", label: "เจ้าหน้าที่ดูแลเอาใจใส่" },
    { number: "7", label: "วันดำเนินการ" },
    { number: "500", label: "ลูกค้าพอใจ" },
    { number: "8,000", label: "สุขสำเร็จในความต้องการ" }
  ];

  const shopImages = [
    "https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=400",
    "https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=400",
    "https://images.unsplash.com/photo-1601758125946-6ec2ef64daf8?w=400",
    "https://thonglorpet.com/_content_html_editor_upload/images/400213D1-C3AC-E299-4062-AD1160DE97BB.jpg",
    "https://images.unsplash.com/photo-1601758174114-e711c0cbaa69?w=400",
    "https://images.unsplash.com/photo-1601758063541-d2f50b4aafb2?w=400"
  ];

  const services = [
    { icon: "✅", text: "24/7 บริการตลอดทั้งสัปดาห์ ทำให้ง่ายต่อการดูแล" },
    { icon: "✅", text: "24/7 อาหาร ทุกมื้อของวันคือความอร่อย" },
    { icon: "✅", text: "24/7 ห้องพักทั้ง พัก และพื้นที่เล่น และดำเนินงานต่าง" },
    { icon: "✅", text: "24/7 พื้นที่ออกกำลังกาย 1,000 ตรม." },
    { icon: "✅", text: "24/7 บริการตรวจสุขภาพจากสัตวแพทย์" },
    { icon: "✅", text: "24/7 พื้นที่เล่นที่ร่มเย็น พื้นที่เดิน 500 ตรม." }
  ];

  return (
    <div className="about-container">
      <SharedHeader />

      {/* Navigation */}
      <div className="hero-cat">
        <nav className="navigation">
          <a href="/home" className="nav-item">หน้าแรก</a>
          <a href="/page/grooming-service" className="nav-item">อาบน้ำ ตัดขน</a>
          <a href="/page/pet-boarding" className="nav-item">รับฝากสัตว์เลี้ยง</a>
          <a href="#" className="nav-item active">เกี่ยวกับเรา</a>
          {(!user || (user.role !== 'admin' && user.role !== 'staff')) && (
            <a href="/page/your-pets" className="nav-item">
              สัตว์เลี้ยงของคุณ
            </a>
          )}
        </nav>
      </div>

      {/* Hero Banner */}
      <div className="about-hero">
      </div>

      {/* Main Content */}
      <div className="about-content">
        <h2 className="main-title">Homey Pets</h2>
        <h3 className="main-subtitle">ค่าบริการรับ-ฝากเลี้ยง สุนัข และแมว</h3>

        {/* Homey Pets Section */}
        <div className="homeypets-section">
          <div className="homeypets-content">
            <h3 className="homeypets-title">Homey Pets</h3>
            <h4 className="homeypets-subtitle">บ้านแห่งความรักสำหรับสัตว์เลี้ยง</h4>
            <p className="homeypets-description">
              Homey Pets มีบริการจำหน่ายสินค้าเพื่อสุนัข และแมว ครบวงจร เริ่มตั้งแต่อาหารแห้ง อาหารเปียก อุปกรณ์ตั้งแต่ขนาดเล็ก
              ไปจนถึงขนาดใหญ่ทั้งเสื้อผ้า ปลอกคอ สายจูง ถุงเท้า ที่นอน รวมไปถึงอุปกรณ์ป้องกัน และยา เฉพาะตัว ให้คุณสามารถเลือกซื้อ
              สินค้าได้อย่างมั่นใจว่าจะได้สินค้าที่มีคุณภาพในราคาพอใจและบริการจัดส่งที่รวดเร็ว
            </p>
          </div>

          {/* Features */}
          <div className="features-grid">
            {features.map((feature, idx) => (
              <div key={idx} className="feature-card">
                <div className="feature-icon">{feature.icon}</div>
                <h4>{feature.title}</h4>
                <p>{feature.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Shop Front Image with Services */}
        <div className="shop-front-section">
          <div className="shop-front-image">
            <img 
              src="https://images.unsplash.com/photo-1588421357574-87938a86fa28?w=600" 
              alt="Homey Pets"
            />
            <div className="shop-logo-overlay">
              <div className="shop-logo-circle">
                <h2>HOMEY</h2>
                <p>Pets</p>
              </div>
            </div>
          </div>

          <div className="services-list">
            <h3>ความเป็นมา ของเรา</h3>
            <p className="services-intro">
              Homey Pets เป็นหนึ่งในร้าน pet friendly ที่ให้บริการครบวงจรสำหรับสัตว์เลี้ยง 
              อาหารสามารถเลือกได้ทั้งยี่ห้อ Royal Canin, Puma, Pro Plan และอีกมากมาย
              รวมไปถึงจำหน่ายอุปกรณ์ต่างๆและเลือกได้มากมายกับบริการของเรา
            </p>
            <ul>
              {services.map((service, idx) => (
                <li key={idx}>
                  <span className="service-icon">{service.icon}</span>
                  {service.text}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Room Types Section */}
        <div className="room-types-section">
          <h3 className="section-title">บริการของเรา</h3>
          <h4 className="section-subtitle">เราให้บริการห้องโรงพัก</h4>
          
          <div className="room-types-grid">
            {roomTypes.map((room, idx) => (
              <div key={idx} className="room-card">
                <img src={room.image} alt={room.title} />
                <h4>{room.title}</h4>
              </div>
            ))}
          </div>
        </div>

        {/* Statistics */}
        <div className="statistics-section">
          {statistics.map((stat, idx) => (
            <div key={idx} className="stat-card">
              <div className="stat-number">{stat.number}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          ))}
        </div>

        {/* Shop Gallery */}
        <div className="shop-gallery-section">
          <h3 className="gallery-title">บรรยากาศภายใน Homey Pets</h3>
          <div className="shop-gallery">
            {shopImages.map((img, idx) => (
              <div key={idx} className="gallery-item">
                <img src={img} alt={`Shop ${idx + 1}`} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default AboutContact;