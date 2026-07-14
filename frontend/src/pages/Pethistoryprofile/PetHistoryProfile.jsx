//ไฟลหน้าลูกค้า (Customer Portal)

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import SharedHeader from '../../components/SharedHeader';
import './PetHistoryProfile.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const THAI_TIME_OPTIONS = { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Bangkok' };
const VACCINE_KEYWORDS = ['วัคซีน', 'vaccine', 'vaccination', '(va)', '(vb)', '(vc)', '(vd)', '(ve)', '(vf)', '(vg)'];

const parseDateValue = (value) => {
  if (!value) {
    return null;
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
};

const combineDateAndTime = (dateValue, timeValue) => {
  if (!dateValue || !timeValue) {
    return null;
  }
  const date = parseDateValue(dateValue);
  if (!date) {
    return null;
  }
  const timeParts = String(timeValue).split(':');
  if (timeParts.length < 2) {
    return null;
  }
  const hours = Number(timeParts[0]);
  const minutes = Number(timeParts[1]);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) {
    return null;
  }
  const combined = new Date(date);
  combined.setHours(hours, minutes, 0, 0);
  return combined;
};

const isVaccineName = (name) => {
  if (!name) {
    return false; 
  }
  const normalized = name.toLowerCase();
  return VACCINE_KEYWORDS.some((keyword) => normalized.includes(keyword));
};

const normalizeTimeString = (value) => {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return null;
  }
  if (typeof value === 'number') {
    return null;
  }
  const trimmed = typeof value === 'string' ? value.trim() : '';
  const match = trimmed.match(/^([0-9]{1,2}):([0-9]{2})$/);
  if (!match) {
    return null;
  }
  const hours = match[1].padStart(2, '0');
  const minutes = match[2];
  return `${hours}:${minutes}`;
};

const formatCurrency = (value) => {
  const number = Number(value) || 0;
  return number.toLocaleString('th-TH');
};

const PetHistoryProfile = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);

  useEffect(() => {
    fetchBookingHistory();
    
    // Auto-dismiss error after 5 seconds
    if (error) {
      const timer = setTimeout(() => setError(''), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const fetchBookingHistory = async () => {
    try {
      setLoading(true);
      setError('');
      const token = localStorage.getItem('token');

      // 🆕 Use new pet-history endpoint instead of my-bookings
      const response = await axios.get(
        `${API_BASE_URL}/api/pet-history`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        console.log('Full API Response:', response.data.data?.histories);
        const historyData = (response.data.data?.histories || [])
          .map((h) => {
            console.log('Individual booking object:', h);
            const addonServicesRaw = h.pricing?.addonServices || [];
            const partitionedAddons = addonServicesRaw.reduce((acc, service) => {
              const name = service.serviceName || service.name || '';
              const price = service.price || 0;
              if (isVaccineName(name)) {
                acc.vaccines.push({ name, price });
              } else {
                acc.services.push({ name, price, status: 'completed' });
              }
              return acc;
            }, { services: [], vaccines: [] });
            const servicesTotal = partitionedAddons.services.reduce((sum, service) => sum + (service.price || 0), 0);
            const vaccinesTotal = partitionedAddons.vaccines.reduce((sum, vaccine) => sum + (vaccine.price || 0), 0);
            const totalAddon = h.pricing?.addonTotal !== undefined
              ? h.pricing.addonTotal
              : servicesTotal + vaccinesTotal;
            const additionalCharges = h.pricing?.additionalCharges || [];
            const additionalChargesTotal = h.pricing?.additionalChargesTotal || additionalCharges.reduce((sum, charge) => sum + (charge.amount || 0), 0);
            const totalAmount = h.pricing?.totalAmount !== undefined
              ? h.pricing.totalAmount
              : (h.pricing?.roomTotal || 0) + totalAddon + (h.pricing?.lateFee || 0) + additionalChargesTotal;
            const roomLabel = h.roomNumber || h.room?.zoneName || h.roomType || 'N/A';
            const rawScheduledCheckIn = parseDateValue(h.scheduledCheckIn) || combineDateAndTime(h.checkInDate, h.checkInTime);
            const rawScheduledCheckOut = parseDateValue(h.scheduledCheckOut) || combineDateAndTime(h.checkOutDate, h.checkOutTime);
            const requestedCheckInTime = parseDateValue(h.requestedCheckInTime) || rawScheduledCheckIn || parseDateValue(h.checkInDate);
            const requestedCheckOutTime = parseDateValue(h.requestedCheckOutTime) || rawScheduledCheckOut || parseDateValue(h.checkOutDate);
            const scheduledCheckIn = rawScheduledCheckIn || requestedCheckInTime;
            const scheduledCheckOut = rawScheduledCheckOut || requestedCheckOutTime;
            const actualCheckInTime = parseDateValue(h.actualCheckInTime);
            const actualCheckOutTime = parseDateValue(h.actualCheckOutTime);
            const bookedCheckInTime = requestedCheckInTime || scheduledCheckIn;
            const bookedCheckOutTime = requestedCheckOutTime || scheduledCheckOut;

            return {
              _id: h._id,
              pet: {
                name: h.petName || h.pet?.name || 'N/A',
                type: h.petType || h.pet?.type || 'dog',
                weight: h.petWeight || h.pet?.weight || 0,
                species: h.petBreed || h.pet?.species || 'N/A',
                photo: h.petPhoto || h.pet?.petImage || ''
              },
              checkInDate: h.checkInDate,
              checkOutDate: h.checkOutDate,
              checkInTime: scheduledCheckIn,
              checkOutTime: scheduledCheckOut,
              bookedCheckInTime,
              bookedCheckOutTime,
              actualCheckInTime,
              actualCheckOutTime,
              duration: h.numberOfNights || 0,
              zone: {
                zoneName: roomLabel,
                info: h.room || null
              },
              boardingService: {
                name: h.roomType || roomLabel,
                price: h.pricing?.roomTotal || 0
              },
              additionalServices: partitionedAddons.services,
              additionalVaccines: partitionedAddons.vaccines,
              additionalCharges: additionalCharges,
              services: partitionedAddons.services.map((service) => service.name),
              basePrice: h.pricing?.roomTotal || 0,
              servicesPrice: totalAddon,
              servicesTotal,
              vaccinesTotal,
              additionalChargesTotal,
              roomRate: h.pricing?.roomRate || 0,
              roomTotal: h.pricing?.roomTotal || 0,
              totalPrice: totalAmount,
              status: 'completed',
              paymentStatus: h.paymentStatus || 'paid',
              visitNumber: h.visitNumber || 0,
              isPromotionEligible: !!h.isPromotionEligible,
              specialNotes: h.specialNotes || '',
              promotion: h.promotion,
              promotionDiscount: h.promotionDiscount,
              createdAt: h.completedAt || h.createdAt,
              completedAt: h.completedAt || h.createdAt
            };
          })
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        setBookings(historyData);
      }
    } catch (err) {
      console.error('Error fetching booking history:', err);
      setError('ไม่สามารถโหลดประวัติการใช้บริการได้');
    } finally {
      setLoading(false);
    }
  };

  const openDetails = (booking) => {
    setSelectedBooking(booking);
  };

  const closeModal = () => {
    setSelectedBooking(null);
  };

  const formatThaiDate = (dateString) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '-'; // Check if date is valid
    const options = {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    };
    return date.toLocaleDateString('th-TH', options);
  };

  const formatTimeString = (value) => {
    if (!value) return '-';
    if (value instanceof Date) {
      return `${value.toLocaleTimeString('th-TH', THAI_TIME_OPTIONS)} น.`;
    }
    if (typeof value === 'number') {
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) {
        return '-';
      }
      return `${date.toLocaleTimeString('th-TH', THAI_TIME_OPTIONS)} น.`;
    }
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (!trimmed) {
        return '-';
      }
      const normalized = normalizeTimeString(trimmed);
      if (normalized) {
        return `${normalized} น.`;
      }
      if (trimmed.endsWith('น.')) {
        return trimmed;
      }
      const parsed = new Date(trimmed);
      if (!Number.isNaN(parsed.getTime())) {
        return `${parsed.toLocaleTimeString('th-TH', THAI_TIME_OPTIONS)} น.`;
      }
      return `${trimmed} น.`;
    }
    return '-';
  };

  const formatActualTime = (value) => {
    if (!value) return '-';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) {
      return formatTimeString(value);
    }
    return `${date.toLocaleTimeString('th-TH', THAI_TIME_OPTIONS)} น.`;
  };

  // Loading State
  if (loading) {
    return (
      <div className="pet-history-container">
        <SharedHeader />
        <div className="hero-cat">
          <nav className="navigation">
            <Link to="/home" className="nav-item">
              หน้าหลัก
            </Link>
            <Link to="/page/grooming-service" className="nav-item">
              อาบน้ำตัดขน
            </Link>
            <Link to="/page/pet-boarding" className="nav-item">
              รับฝากสัตว์เลี้ยง
            </Link>
            <Link to="/page/about-contact" className="nav-item">
              เกี่ยวกับเรา
            </Link>
            {true && (
              <Link to="/page/your-pets" className="nav-item">
                สัตว์เลี้ยงของคุณ
              </Link>
            )}
            
          </nav>
        </div>
        <div className="loading-container">
          <div className="spinner"></div>
          <p className="loading-text">กำลังโหลดประวัติ...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="pet-history-container">
      {/* Header */}
      <SharedHeader />

      {/* Navigation */}
      <div className="hero-cat">
        <nav className="navigation">
          <Link to="/home" className="nav-item">
            หน้าหลัก
          </Link>
          <Link to="/page/grooming-service" className="nav-item">
            อาบน้ำตัดขน
          </Link>
          <Link to="/page/pet-boarding" className="nav-item">
            รับฝากสัตว์เลี้ยง
          </Link>
          <Link to="/page/about-contact" className="nav-item">
            เกี่ยวกับเรา
          </Link>
          {true && (
            <Link to="/page/your-pets" className="nav-item">
              สัตว์เลี้ยงของคุณ
            </Link>
          )}
          
        </nav>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="alert alert-error">
          <span className="alert-icon">⚠️</span>
          {error}
        </div>
      )}
      <br />

      {/* Hero Section */}
      <div className="pethistoryprofile-hero">
        <div className="hero-content">
          <h1 className="hero-title">ประวัติการใช้บริการ</h1>
          <p className="hero-subtitle">
            {bookings.length > 0
              ? `🎉 คุณได้ใช้บริการ ${bookings.length} ครั้ง`
              : '📭 ยังไม่มีประวัติการใช้บริการ'}
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="content-wrapper">
        {bookings.length === 0 ? (
          // Empty State
          <div className="empty-state">
            <div className="empty-icon">📜</div>
            <h2 className="empty-title">ยังไม่มีประวัติการใช้บริการ</h2>
            <p className="empty-subtitle">
              เมื่อคุณใช้บริการฝากสัตว์เลี้ยง ประวัติจะแสดงที่นี่
            </p>
            <Link to="/page/pet-boarding" className="empty-cta">
              ดูบริการฝากสัตว์เลี้ยง →
            </Link>
          </div>
        ) : (
          // Cards Grid
          <div className="cards-grid">
            {bookings.map((booking) => (
              <BookingCard
                key={booking._id}
                booking={booking}
                onOpenDetails={() => openDetails(booking)}
                formatThaiDate={formatThaiDate}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {selectedBooking && (
        <DetailModal
          booking={selectedBooking}
          onClose={closeModal}
          formatThaiDate={formatThaiDate}
          formatTimeString={formatTimeString}
          formatActualTime={formatActualTime}
        />
      )}
    </div>
  );
};

// Booking Card Component
const BookingCard = ({
  booking,
  onOpenDetails,
  formatThaiDate,
}) => {
  const petIcon = booking.pet?.type === 'dog' ? '🐕' : '🐱';

  return (
    <div className="booking-card" onClick={onOpenDetails}>
      {/* Badge */}
      <div className="card-badge">#{booking._id.slice(-6)}</div>

      {/* Card Content */}
      <div className="card-content">
        {/* Header Row - Pet Name */}
        <div className="card-header">
          <div className="pet-info">
            <span className="pet-icon">{petIcon}</span>
            <span className="pet-name">{booking.pet?.name || 'N/A'}</span>
          </div>
        </div>

        {/* Status Badges */}
        <div className="status-badges">
          <span
            className={`status-badge ${
              booking.status === 'completed' ? 'status-completed' : 'status-checked-out'
            }`}
          >
            {booking.status === 'completed' ? '✅ เสร็จสิ้น' : '🔵 เช็คเอาท์แล้ว'}
          </span>
          {booking.paymentStatus === 'completed' && (
            <span className="status-badge status-paid">💳 จ่ายแล้ว</span>
          )}
        </div>

        {/* Date Range */}
        <div className="info-row">
          <span className="info-icon">📅</span>
          <span className="info-text">
            {formatThaiDate(booking.checkInDate)} → {formatThaiDate(booking.checkOutDate)}
          </span>
        </div>

        {/* Duration */}
        <div className="info-row">
          <span className="info-icon">⏱️</span>
          <span className="info-text">{booking.duration || 0} วัน</span>
        </div>

        {/* Zone */}
        <div className="info-row">
          <span className="info-icon">🏠</span>
          <span className="info-text">{booking.zone?.zoneName || 'N/A'}</span>
        </div>

        {/* Price */}
        <div className="info-row price-highlight">
          <span className="info-icon">💰</span>
          <span className="info-text price-text">
            ฿{formatCurrency(booking.totalPrice)}
          </span>
        </div>

        {/* View Details Button */}
        <button className="details-button">
          📋 ดูรายละเอียด →
        </button>
      </div>
    </div>
  );
};

// Detail Modal Component
const DetailModal = ({
  booking,
  onClose,
  formatThaiDate,
  formatTimeString,
  formatActualTime,
}) => {
  const petIcon = booking.pet?.type === 'dog' ? '🐕' : '🐱';
  const basePrice = booking.basePrice || 0;
  const nights = booking.duration || 0;
  const roomName = booking.boardingService?.name || booking.zone?.zoneName || 'บริการฝากสัตว์เลี้ยง';
  const roomRate = booking.roomRate || booking.pricing?.roomRate || 0;
  const roomTotal = booking.roomTotal || basePrice;
  const additionalServices = booking.additionalServices || [];
  const additionalVaccines = booking.additionalVaccines || [];
  const additionalCharges = booking.additionalCharges || [];
  const servicesTotal = booking.servicesTotal !== undefined ? booking.servicesTotal : additionalServices.reduce((sum, item) => sum + (item.price || 0), 0);
  const vaccinesTotal = booking.vaccinesTotal !== undefined ? booking.vaccinesTotal : additionalVaccines.reduce((sum, item) => sum + (item.price || 0), 0);
  const additionalChargesTotal = booking.additionalChargesTotal !== undefined ? booking.additionalChargesTotal : additionalCharges.reduce((sum, item) => sum + (item.amount || 0), 0);

  return (
    <>
      {/* Backdrop */}
      <div className="modal-backdrop" onClick={onClose}></div>

      {/* Modal */}
      <div className="detail-modal">
        {/* Modal Header */}
        <div className="modal-header">
          <div className="modal-title-section">
            <span className="modal-pet-icon">{petIcon}</span>
            <h2 className="modal-title">{booking.pet?.name || 'N/A'}</h2>
          </div>
          <button className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Modal Divider */}
        <div className="modal-divider"></div>

        {/* Modal Content */}
        <div className="pet-history-modal-content">
          {/* Booking ID */}
          <div className="modal-badge">
            Booking ID: <strong>#{booking._id.slice(-6)}</strong>
          </div>

          {/* Status Section */}
          <div className="modal-section">
            <h3 className="modal-section-title">📊 สถานะการจอง</h3>
            <div className="status-row">
              <span className="status-label">สถานะการเข้า:</span>
              <span
                className={`status-value ${
                  booking.status === 'completed' ? 'status-completed' : 'status-checked-out'
                }`}
              >
                {booking.status === 'completed' ? '✅ เสร็จสิ้น' : '🔵 เช็คเอาท์แล้ว'}
              </span>
            </div>
            {booking.paymentStatus === 'completed' && (
              <div className="status-row">
                <span className="status-label">การชำระเงิน:</span>
                <span className="status-value status-paid">💳 จ่ายแล้ว</span>
              </div>
            )}
          </div>

          {/* Date & Time Section */}
          <div className="modal-section">
            <h3 className="modal-section-title">📅 วันที่และเวลา</h3>
            <div className="detail-row">
              <span className="detail-label">วันเข้า:</span>
              <span className="detail-value">{formatThaiDate(booking.checkInDate)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">วันออก:</span>
              <span className="detail-value">{formatThaiDate(booking.checkOutDate)}</span>
            </div>
            <div className="detail-row">
              <span className="detail-label">ระยะเวลา:</span>
              <span className="detail-value">{booking.duration || 0} วัน</span>
            </div>
            <div className="time-section">
              <div className="time-detail">
                <span className="time-label">🕐 เข้า (เวลาที่จองไว้):</span>
                <span className="time-value">
                  {formatTimeString(booking.bookedCheckInTime)}
                </span>
              </div>
              {booking.actualCheckInTime && (
                <div className="time-detail">
                  <span className="time-label">✓ เข้าจริง:</span>
                  <span className="time-value">
                    {formatActualTime(booking.actualCheckInTime)}
                  </span>
                </div>
              )}
              <div className="time-detail">
                <span className="time-label">🕐 ออก (เวลาที่จองไว้):</span>
                <span className="time-value">
                  {formatTimeString(booking.bookedCheckOutTime)}
                </span>
              </div>
              {booking.actualCheckOutTime && (
                <div className="time-detail">
                  <span className="time-label">✓ ออกจริง:</span>
                  <span className="time-value">
                    {formatActualTime(booking.actualCheckOutTime)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Pet Info Section */}
          <div className="modal-section">
            <h3 className="modal-section-title">🐾 ข้อมูลสัตว์เลี้ยง</h3>
            <div className="detail-row">
              <span className="detail-label">ชนิด:</span>
              <span className="detail-value">
                {booking.pet?.type === 'dog' ? 'สุนัข' : 'แมว'}
              </span>
            </div>
            {booking.pet?.weight && (
              <div className="detail-row">
                <span className="detail-label">น้ำหนัก:</span>
                <span className="detail-value">{booking.pet.weight} kg</span>
              </div>
            )}
          </div>

          {/* Zone Section */}
          <div className="modal-section">
            <h3 className="modal-section-title">🏠 โซนที่อยู่</h3>
            <div className="detail-row">
              <span className="detail-label">โซน:</span>
              <span className="detail-value">{booking.zone?.zoneName || 'N/A'}</span>
            </div>
          </div>

          {/* Services Section */}
          {(booking.boardingService || (booking.additionalServices && booking.additionalServices.length > 0)) && (
            <div className="modal-section">
              <h3 className="modal-section-title">🛎️ บริการ</h3>
              <div className="services-list">
                {booking.boardingService && (
                  <span className="service-item service-main">
                    🏨 {booking.boardingService.name || 'บริการฝากสัตว์เลี้ยง'}
                  </span>
                )}
                {booking.additionalServices && booking.additionalServices.length > 0 && (
                  <>
                    {booking.additionalServices.map((service, idx) => (
                      <span key={idx} className="service-item">
                        ✓ {service.name} {service.price ? `฿${service.price}` : ''}
                      </span>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Vaccines Section */}
          {booking.additionalVaccines && booking.additionalVaccines.length > 0 && (
            <div className="modal-section">
              <h3 className="modal-section-title">💉 วัคซีน</h3>
              <div className="services-list">
                {booking.additionalVaccines.map((vaccine, idx) => (
                  <span key={idx} className="service-item service-vaccine">
                    💉 {vaccine.name} {vaccine.price ? `฿${vaccine.price}` : ''}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Promotion Section */}
          {(booking.promotion || booking.promotionDiscount) && (
            <div className="modal-section">
              <h3 className="modal-section-title">🎉 โปรโมชั่น</h3>
              <div className="services-list">
                {booking.promotion && (
                  <span className="service-item service-promotion">
                    🎉 {booking.promotion}
                  </span>
                )}
                {booking.promotionDiscount && (
                  <div className="price-row-detail">
                    <span className="price-label-detail">ส่วนลดโปรโมชั่น</span>
                    <span className="price-value-detail" style={{ color: 'red' }}>
                      -฿{formatCurrency(booking.promotionDiscount)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Price Section */}
          <div className="modal-section price-section">
            <h3 className="modal-section-title">💳 รายละเอียดราคา</h3>
            <div className="price-breakdown-list">
              <div className="price-row-detail">
                <span className="price-label-detail">ห้องพัก ({roomName})</span>
                <span className="price-value-detail">฿{formatCurrency(roomTotal)}</span>
              </div>
              {(nights > 0 || roomRate > 0) && (
                <div className="price-row-detail">
                  <span className="price-label-detail">
                    {[
                      nights > 0 ? `${nights} วัน` : null,
                      roomRate > 0 ? `฿${formatCurrency(roomRate)}/วัน` : null
                    ].filter(Boolean).join(' × ')}
                  </span>
                </div>
              )}
              {additionalServices.length > 0 && (
                <>
                  <div className="price-row-detail">
                    <span className="price-label-detail">บริการเสริม</span>
                    <span className="price-value-detail">฿{formatCurrency(servicesTotal)}</span>
                  </div>
                  {additionalServices.map((service, idx) => (
                    <div key={`service-${idx}`} className="price-row-detail">
                      <span className="price-label-detail">- {service.name}</span>
                      <span className="price-value-detail">฿{formatCurrency(service.price)}</span>
                    </div>
                  ))}
                </>
              )}
              {additionalVaccines.length > 0 && (
                <>
                  <div className="price-row-detail">
                    <span className="price-label-detail">วัคซีน</span>
                    <span className="price-value-detail">฿{formatCurrency(vaccinesTotal)}</span>
                  </div>
                  {additionalVaccines.map((vaccine, idx) => (
                    <div key={`vaccine-${idx}`} className="price-row-detail">
                      <span className="price-label-detail">- {vaccine.name}</span>
                      <span className="price-value-detail">฿{formatCurrency(vaccine.price)}</span>
                    </div>
                  ))}
                </>
              )}
              {booking.additionalCharges && booking.additionalCharges.length > 0 && (
                <>
                  <div className="price-row-detail">
                    <span className="price-label-detail">ค่าบริการเพิ่มเติม</span>
                    <span className="price-value-detail">฿{formatCurrency(additionalChargesTotal)}</span>
                  </div>
                  {booking.additionalCharges.map((charge, idx) => (
                    <div key={`charge-${idx}`} className="price-row-detail">
                      <span className="price-label-detail">- {charge.reason}</span>
                      <span className="price-value-detail">฿{formatCurrency(charge.amount)}</span>
                    </div>
                  ))}
                </>
              )}
              <div className="price-row-detail price-total-row">
                <span className="price-label-detail price-total-label">รวมทั้งสิ้น:</span>
                <span className="price-value-detail price-total-value">
                  ฿{formatCurrency(booking.totalPrice)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer">
          <button className="modal-close-button" onClick={onClose}>
            ปิด
          </button>
        </div>
      </div>
    </>
  );
};

export default PetHistoryProfile;