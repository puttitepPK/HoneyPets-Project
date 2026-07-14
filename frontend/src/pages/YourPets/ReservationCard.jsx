import React, { useState, useEffect } from "react";
import "./ReservationCard.css";

const ReservationCard = ({ booking, onPaymentClick, onCancelClick }) => {
  const [timeLeft, setTimeLeft] = useState("");
  const [countdownLabel, setCountdownLabel] = useState("");
  const [isCheckoutReached, setIsCheckoutReached] = useState(false);
  const [bookingStatus, setBookingStatus] = useState("");
  const [zoneNames, setZoneNames] = useState({});
  const [refundInfo, setRefundInfo] = useState(null);

  const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

  // Zone name mapping - maps zone ObjectIds to human-readable names (fallback only)
  const zoneIdToName = {
    "6908da60af58fb732f7ec06a": "Cat Zone",
    "6908da60af58fb732f7ec06b": "Small Dog Zone",
    "6908da60af58fb732f7ec06c": "Large Dog Zone"
  };

  // Fetch zones from API on component mount as fallback
  useEffect(() => {
    const fetchZones = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/zones`);
        if (response.ok) {
          const data = await response.json();
          if (data.data && data.data.zones) {
            const zoneMappings = {};
            data.data.zones.forEach(zone => {
              zoneMappings[zone._id] = zone.zoneName;
              console.log(`🔄 API Zone loaded: ${zone._id} → ${zone.zoneName}`);
            });
            setZoneNames(zoneMappings);
            console.log("✅ Zone API fetch completed, mappings updated");
          }
        } else {
          console.warn("⚠️ Zone API returned non-OK status:", response.status);
        }
      } catch (error) {
        console.error("❌ Failed to fetch zones from API:", error);
      }
    };
    fetchZones();
  }, [API_BASE_URL]);

  // Format date to Thai locale
  const formatDateToThai = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    const options = { year: "numeric", month: "long", day: "numeric" };
    return date.toLocaleDateString("th-TH", options);
  };

  // Format time with date
  const formatDateTime = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    return date.toLocaleDateString("th-TH", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // Calculate countdown - 🔗 LINKED TO BOOKING DATES
  useEffect(() => {
    if (!booking.checkInDate || !booking.checkOutDate) {
      console.warn("⚠️ Missing booking dates:", { checkInDate: booking.checkInDate, checkOutDate: booking.checkOutDate });
      return;
    }

    const updateCountdown = () => {
      const checkInDate = new Date(booking.checkInDate);
      const checkOutDate = new Date(booking.checkOutDate);
      const now = new Date();

      // If checkout has passed
      if (now >= checkOutDate) {
        setIsCheckoutReached(true);
        setTimeLeft("");
        setCountdownLabel("ออกพักแล้ว");
        setBookingStatus("completed");
        return;
      }

      // Determine if we're before or after check-in
      let targetDate = now < checkInDate ? checkInDate : checkOutDate;
      let label = now < checkInDate ? "เหลือเวลาเข้าฝาก" : "เหลือเวลาออก";

      const timeDiff = targetDate - now;

      if (timeDiff <= 0) {
        setTimeLeft("0 วินาที");
        setCountdownLabel("เข้าพักแล้ว");
        setBookingStatus("checked-in");
        return;
      }

      const days = Math.floor(timeDiff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);

      setTimeLeft(`${days} วัน ${hours} ชั่วโมง ${minutes} นาที ${seconds} วินาที`);
      setCountdownLabel(label);
      setIsCheckoutReached(false);
      setBookingStatus("upcoming");
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [booking.checkInDate, booking.checkOutDate]);

  // Calculate duration
  const calculateDuration = () => {
    const checkIn = new Date(booking.checkInDate);
    const checkOut = new Date(booking.checkOutDate);
    const days = Math.ceil((checkOut - checkIn) / (1000 * 60 * 60 * 24));
    return days;
  };

  // Calculate refund information
  const calculateRefund = () => {
    const now = new Date();
    const checkIn = new Date(booking.checkInDate);
    const millisecondsPerDay = 1000 * 60 * 60 * 24;
    const daysRemaining = Math.ceil((checkIn - now) / millisecondsPerDay);

    let refundPercentage = 0;
    let refundCategory = '';

    if (daysRemaining >= 10) {
      refundPercentage = 100;
      refundCategory = '10-14 days before';
    } else if (daysRemaining >= 4) {
      refundPercentage = 50;
      refundCategory = '4-9 days before';
    } else {
      refundPercentage = 0;
      refundCategory = 'Less than 4 days before';
    }

    const refundAmount = Math.round((booking.totalPrice * refundPercentage) / 100);

    return {
      percentage: refundPercentage,
      amount: refundAmount,
      category: refundCategory,
      daysRemaining
    };
  };

  const duration = calculateDuration();

  // Update refund info when booking changes
  useEffect(() => {
    if (booking.status === 'confirmed') {
      setRefundInfo(calculateRefund());
    }
  }, [booking]);

  // Helper function to get zone name
  const getZoneName = () => {
    if (!booking.zone) {
      return 'ไม่ระบุ';
    }

    // Case 1: Zone is a full object with zoneName property (ideal case - backend populate worked)
    if (typeof booking.zone === 'object' && booking.zone.zoneName) {
      return booking.zone.zoneName;
    }

    // Case 2: Zone is an object with _id but missing zoneName - try to resolve it
    if (typeof booking.zone === 'object' && booking.zone._id) {
      const zoneId = booking.zone._id.toString ? booking.zone._id.toString() : booking.zone._id;
      const zoneName = zoneNames[zoneId] || zoneIdToName[zoneId];
      if (zoneName) {
        return zoneName;
      }
      // If we still can't find it, return unknown
      return 'ไม่ระบุ';
    }

    // Case 3: Zone is a string ID - try to resolve it
    if (typeof booking.zone === 'string') {
      const zoneName = zoneNames[booking.zone] || zoneIdToName[booking.zone];
      if (zoneName) {
        return zoneName;
      }
      // Truncate very long IDs for display
      return booking.zone.length > 20 ? `${booking.zone.substring(0, 12)}...` : booking.zone;
    }

    // Fallback
    return 'ไม่ระบุ';
  };

  return (
    <div className="reservation-card">
      <div className="reservation-header">
        <div className="pet-info">
          <span className="pet-emoji">
            {booking.pet?.type === "dog" ? "🐕" : "🐱"}
          </span>
          <div className="pet-details">
            <h3 className="pet-name">{booking.pet?.name || "Pet"}</h3>
            <p className="pet-type">
              {booking.pet?.type === "dog" ? "สุนัข" : "แมว"}
            </p>
          </div>
        </div>
        <div className="header-right">
          <span className="countdown-label">{countdownLabel}</span>
          {booking.paymentStatus === "pending" && onPaymentClick && (
            <button
              className="pay-button"
              onClick={() => onPaymentClick(booking)}
              title="คลิกเพื่อชำระเงิน"
            >
              💳 ชำระเงิน
            </button>
          )}
        </div>
      </div>

      <div className="countdown-section">
        <p className="countdown-text">{timeLeft}</p>
      </div>

      {/* 📅 BOOKING DATES - LINKED TO COUNTDOWN */}
      <div className="date-section">
        <div className="date-item">
          <label>📍 เข้าฝาก</label>
          <p>{formatDateToThai(booking.checkInDate)}</p>
          <small>{booking.checkInDate && new Date(booking.checkInDate).toLocaleTimeString('th-TH', {hour: '2-digit', minute: '2-digit'})}</small>
        </div>
        <div className="date-item">
          <label>📍 ออก</label>
          <p>{formatDateToThai(booking.checkOutDate)}</p>
          <small>{booking.checkOutDate && new Date(booking.checkOutDate).toLocaleTimeString('th-TH', {hour: '2-digit', minute: '2-digit'})}</small>
        </div>
      </div>

      <div className="duration-section">
        <span className="duration-badge">📅 {duration} วัน</span>
      </div>

      {/* Display Zone Information */}
      {booking.zone && (
        <div className="zone-section" style={{
          padding: "10px 15px",
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          borderRadius: "8px",
          color: "white",
          marginTop: "10px",
          textAlign: "center"
        }}>
          <p style={{ margin: "5px 0", fontSize: "14px", fontWeight: "500" }}>
            🏠 <strong>โซน:</strong> {getZoneName()}
          </p>
        </div>
      )}

      {booking.services && booking.services.length > 0 && (
        <div className="services-section">
          <h4>🛁 บริการรวม</h4>
          <ul className="services-list">
            {booking.services.map((service, index) => (
              <li key={index}>
                {service.name ? `${service.name}` : `${service}`}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="price-section">
        <span className="total-price">
          💰 ฿{booking.totalPrice?.toLocaleString("th-TH") || "0"}
        </span>
      </div>

      {/* Refund Information */}
      {refundInfo && booking.status === 'confirmed' && (
        <div className="refund-info-section">
          <div className="refund-info-box">
            <p className="refund-label">💸 หากยกเลิก:</p>
            <p className="refund-amount">จะได้คืน: ฿{refundInfo.amount.toLocaleString("th-TH")} ({refundInfo.percentage}%)</p>
            <p className="refund-category">{refundInfo.daysRemaining} วันก่อนการจอง</p>
          </div>
        </div>
      )}



      {/* Booking Status Badge */}
      <div style={{
        padding: "10px",
        textAlign: "center",
        marginTop: "10px",
        borderTop: "1px solid #e5e7eb"
      }}>
        <span style={{
          display: "inline-block",
          padding: "6px 12px",
          borderRadius: "20px",
          fontSize: "12px",
          fontWeight: "600",
          background: bookingStatus === "completed" ? "#10b981" :
                      bookingStatus === "checked-in" ? "#f59e0b" :
                      "#6366f1",
          color: "white"
        }}>
          {bookingStatus === "completed" && "✓ สำเร็จ"}
          {bookingStatus === "checked-in" && "⏳ เข้าพักแล้ว"}
          {bookingStatus === "upcoming" && "🔜 เตรียมพร้อม"}
          {!bookingStatus && "📍 ติดตามสถานะ"}
        </span>
      </div>
    </div>
  );
};

export default ReservationCard;
