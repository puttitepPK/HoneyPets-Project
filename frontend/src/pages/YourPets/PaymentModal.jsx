import React, { useState, useEffect } from 'react';
import axios from 'axios';
import './PaymentModal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const PaymentModal = ({ isOpen, onClose, booking, onPaymentSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('qr-promptpay');
  const [showQRCode, setShowQRCode] = useState(false);
  const [bookingData, setBookingData] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [userPromotions, setUserPromotions] = useState([]);
  const [selectedPromotion, setSelectedPromotion] = useState(null);
  const [discountInfo, setDiscountInfo] = useState({
    originalPrice: 0,
    discountAmount: 0,
    finalPrice: 0
  });

  useEffect(() => {
    if (isOpen && booking?._id) {
      fetchBookingDetails();
      fetchUserPromotions();
    }
  }, [isOpen, booking?._id]);

  const fetchBookingDetails = async () => {
    try {
      setDataLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/bookings/${booking._id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      if (response.data.success) {
        setBookingData(response.data.data.booking);
      }
    } catch (err) {
      console.error('Error fetching booking details:', err);
      setBookingData(booking);
    } finally {
      setDataLoading(false);
    }
  };

  const fetchUserPromotions = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/promotions/user/available`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        setUserPromotions(response.data.data.promotions);
      }
    } catch (error) {
      console.error('Error fetching promotions:', error);
    }
  };

  const handlePromotionSelect = (promotion) => {
    const originalPrice = booking?.totalPrice || 0;
    const discountAmount = Math.round((originalPrice * promotion.discountPercentage) / 100);
    const finalPrice = Math.max(0, originalPrice - discountAmount);

    setSelectedPromotion(promotion);
    setDiscountInfo({
      originalPrice,
      discountAmount,
      finalPrice
    });
  };

  const handleRemovePromotion = () => {
    const originalPrice = booking?.totalPrice || 0;
    setSelectedPromotion(null);
    setDiscountInfo({
      originalPrice,
      discountAmount: 0,
      finalPrice: originalPrice
    });
  };

  if (!isOpen || !booking) return null;

  const displayBooking = bookingData || booking;

  const resolveZoneName = () => {
    if (displayBooking.zoneName) {
      return displayBooking.zoneName;
    }
    if (!displayBooking.zone) {
      return 'ไม่ระบุ';
    }
    if (typeof displayBooking.zone === 'object' && displayBooking.zone.zoneName) {
      return displayBooking.zone.zoneName;
    }
    return 'ไม่ระบุ';
  };

  const formatCurrency = (value) => `฿${Number(value || 0).toLocaleString('th-TH', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })}`;

  const duration = Number(displayBooking.duration) || 0;
  const basePrice = Number(displayBooking.basePrice) || 0;
  const dailyRate = duration > 0 ? basePrice / duration : 0;

  const additionalServiceItems = [
    ...(Array.isArray(displayBooking.additionalServices)
      ? displayBooking.additionalServices.map((service) => ({
          name: service.name || service.service?.name || 'บริการเสริม',
          price: service.price ?? service.amount ?? null
        }))
      : []),
    ...(Array.isArray(displayBooking.additionalVaccines)
      ? displayBooking.additionalVaccines.map((vaccine) => ({
          name: vaccine.name,
          price: vaccine.price ?? null
        }))
      : [])
  ];

  const serviceSet = new Set(additionalServiceItems.map((item) => item.name));

  if (Array.isArray(displayBooking.services)) {
    displayBooking.services.forEach((serviceName) => {
      if (!serviceName) {
        return;
      }
      if (!serviceSet.has(serviceName)) {
        additionalServiceItems.push({ name: serviceName, price: null });
        serviceSet.add(serviceName);
      }
    });
  }

  const zoneName = resolveZoneName();

  const handlePaymentMethodChange = (method) => {
    setSelectedPaymentMethod(method);
    setShowQRCode(method === 'qr-promptpay');
  };

  const handleSimulatePayment = async () => {
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      
      const payload = {
        bookingId: displayBooking._id,
        amount: selectedPromotion ? discountInfo.finalPrice : displayBooking.totalPrice,
        method: selectedPaymentMethod,
      };

      if (selectedPromotion) {
        payload.promotionId = selectedPromotion._id;
      }
      
      const response = await axios.post(
        `${API_BASE_URL}/api/payments/simulate`,
        payload,
        {
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (response.data.success) {
        setSuccess('✅ ชำระเงินสำเร็จ! กำลังอัพเดตข้อมูลการจอง...');
        setTimeout(() => {
          onPaymentSuccess();
          onClose();
        }, 2000);
      }
    } catch (error) {
      console.error('Error simulating payment:', error);
      if (error.response?.data?.message) {
        setError(error.response.data.message);
      } else {
        setError('เกิดข้อผิดพลาดในการชำระเงิน กรุณาลองใหม่อีกครั้ง');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="payment-modal-overlay" onClick={onClose}>
      <div className="payment-modal-container" onClick={(e) => e.stopPropagation()}>
        <div className="payment-modal-header">
          <h2>💳 ชำระเงินการจอง</h2>
          <button className="payment-modal-close" onClick={onClose}>✕</button>
        </div>

        {error && (
          <div className="payment-alert payment-alert-error">
            <span>⚠️</span> {error}
          </div>
        )}

        {success && (
          <div className="payment-alert payment-alert-success">
            <span>✓</span> {success}
          </div>
        )}

        <div className="payment-modal-body">
          {dataLoading && (
            <div style={{ textAlign: 'center', padding: '20px', color: '#666' }}>
              ⏳ กำลังโหลดรายละเอียดการจอง...
            </div>
          )}

          {/* Payment Summary */}
          <div className="payment-summary-section">
            <h3>📋 รายละเอียดราคา</h3>
            <div className="payment-summary-box">
              <div style={{ fontFamily: 'monospace', fontSize: '13px', lineHeight: '1.6' }}>
                <div style={{ borderBottom: '1px solid #ddd', paddingBottom: '8px', marginBottom: '8px' }}>
                 
                </div>

                {/* Accommodation Section */}
                {displayBooking.zone && (
                  <div style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid #ddd' }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '6px', color: '#333' }}>
                      ที่พักทั่วไป ({zoneName})
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#555' }}>
                      <span>{duration} วัน × {formatCurrency(dailyRate)}/วัน</span>
                      <span style={{ fontWeight: 'bold' }}>{formatCurrency(basePrice)}</span>
                    </div>
                  </div>
                )}

                {/* Additional Services Section */}
                {displayBooking.additionalServices && displayBooking.additionalServices.length > 0 && (
                  <div style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid #ddd' }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '6px', color: '#333' }}>
                      บริการเสริม
                    </div>
                    {displayBooking.additionalServices.map((service, index) => (
                      <div
                        key={`service-${index}`}
                        style={{ display: 'flex', justifyContent: 'space-between', color: '#555', marginBottom: '4px' }}
                      >
                        <span>- {service.name || service.service?.name || 'บริการ'}</span>
                        <span style={{ fontWeight: '600' }}>{formatCurrency(service.price || 0)}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Vaccinations Section */}
                {displayBooking.additionalVaccines && displayBooking.additionalVaccines.length > 0 && (
                  <div style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid #ddd' }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '6px', color: '#333' }}>
                      วัคซีน
                    </div>
                    {displayBooking.additionalVaccines.map((vaccine, index) => (
                      <div
                        key={`vaccine-${index}`}
                        style={{ display: 'flex', justifyContent: 'space-between', color: '#555', marginBottom: '4px' }}
                      >
                        <span>
                          - {vaccine.name || vaccine.vaccineType?.name || 'วัคซีน'} ({vaccine.vaccineType?.code || 'N/A'})
                        </span>
                        <span style={{ fontWeight: '600' }}>{formatCurrency(vaccine.price || 0)}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ borderBottom: '1px solid #ddd', paddingBottom: '8px', marginBottom: '8px' }}>
                  
                </div>

                {/* Promotion Discount */}
                {selectedPromotion && discountInfo.discountAmount > 0 && (
                  <div style={{ marginBottom: '12px', paddingBottom: '12px', borderBottom: '1px solid #ddd' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16a34a', marginBottom: '4px' }}>
                      <span style={{ fontWeight: 'bold' }}>🎉 {selectedPromotion.name}</span>
                      <span style={{ fontWeight: 'bold' }}>-{formatCurrency(discountInfo.discountAmount)}</span>
                    </div>
                  </div>
                )}

                {/* Total Amount */}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '15px' }}>
                  <span style={{ fontWeight: 'bold', color: '#333' }}>จำนวนเงินรวม</span>
                  <span style={{ fontWeight: 'bold', fontSize: '18px', color: '#2563eb' }}>
                    {formatCurrency(selectedPromotion ? discountInfo.finalPrice : displayBooking.totalPrice)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Promotions Section */}
          {userPromotions.length > 0 && (
            <div className="payment-promotions-section" style={{
              backgroundColor: '#fff',
              padding: '16px',
              borderRadius: '8px',
              marginBottom: '16px',
              border: '1px solid #e5e7eb'
            }}>
              <h3 style={{ marginBottom: '12px', color: '#333', fontSize: '14px', fontWeight: '600' }}>
                🎉 โปรโมชั่นที่มีให้
              </h3>
              <div style={{ space: '8px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {userPromotions.map((promo) => (
                  <label
                    key={promo._id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '10px',
                      border: selectedPromotion?._id === promo._id ? '2px solid #16a34a' : '1px solid #e5e7eb',
                      borderRadius: '6px',
                      backgroundColor: selectedPromotion?._id === promo._id ? '#f0fdf4' : '#fff',
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    <input
                      type="radio"
                      name="promotion"
                      checked={selectedPromotion?._id === promo._id}
                      onChange={() => handlePromotionSelect(promo)}
                      style={{ marginRight: '12px', cursor: 'pointer' }}
                    />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: '600', color: '#333', marginBottom: '4px' }}>
                        {promo.name}
                      </div>
                      <div style={{ fontSize: '12px', color: '#666' }}>
                        {promo.discountPercentage}% OFF • หมดเขตวันที่ {new Date(promo.expirationDate).toLocaleDateString('th-TH')}
                      </div>
                    </div>
                    <div style={{
                      backgroundColor: '#16a34a',
                      color: '#fff',
                      padding: '6px 10px',
                      borderRadius: '4px',
                      fontSize: '12px',
                      fontWeight: '600',
                      whiteSpace: 'nowrap'
                    }}>
                      {promo.discountPercentage}% OFF
                    </div>
                  </label>
                ))}
              </div>

              {selectedPromotion && (
                <button
                  onClick={handleRemovePromotion}
                  style={{
                    width: '100%',
                    marginTop: '10px',
                    padding: '8px 12px',
                    backgroundColor: '#e5e7eb',
                    color: '#333',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: '500',
                    fontSize: '13px'
                  }}
                >
                  ✕ ยกเลิกโปรโมชั่น
                </button>
              )}
            </div>
          )}

          {/* Payment Methods */}
          <div className="payment-methods-section">
            <h3>💳 วิธีการชำระเงิน</h3>
            <div className="payment-methods-grid">
              <label className="payment-method-card">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="qr-promptpay"
                  checked={selectedPaymentMethod === 'qr-promptpay'}
                  onChange={(e) => handlePaymentMethodChange(e.target.value)}
                />
                <div className="payment-method-content">
                  <span className="payment-method-icon">📱</span>
                  <span className="payment-method-name">QR PromptPay</span>
                </div>
              </label>

              <label className="payment-method-card">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="bank-transfer"
                  checked={selectedPaymentMethod === 'bank-transfer'}
                  onChange={(e) => handlePaymentMethodChange(e.target.value)}
                />
                <div className="payment-method-content">
                  <span className="payment-method-icon">🏦</span>
                  <span className="payment-method-name">โอนธนาคาร</span>
                </div>
              </label>

              <label className="payment-method-card">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="credit-card"
                  checked={selectedPaymentMethod === 'credit-card'}
                  onChange={(e) => handlePaymentMethodChange(e.target.value)}
                />
                <div className="payment-method-content">
                  <span className="payment-method-icon">💳</span>
                  <span className="payment-method-name">บัตรเครดิต</span>
                </div>
              </label>

              <label className="payment-method-card">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cash"
                  checked={selectedPaymentMethod === 'cash'}
                  onChange={(e) => handlePaymentMethodChange(e.target.value)}
                />
                <div className="payment-method-content">
                  <span className="payment-method-icon">💵</span>
                  <span className="payment-method-name">เงินสด</span>
                </div>
              </label>
            </div>
          </div>

          {/* QR Code Display */}
          {showQRCode && (
            <div className="payment-qr-section">
              <h3>📲 QR Code PromptPay</h3>
              <div className="payment-qr-container">
                <div className="payment-qr-box">
                  <div className="qr-placeholder">
                    {/* Simulated QR Code */}
                    <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                      {/* This is a placeholder for QR code */}
                      <defs>
                        <pattern id="qr" x="0" y="0" width="10" height="10" patternUnits="userSpaceOnUse">
                          <rect width="10" height="10" fill="#ffffff"/>
                          <rect width="5" height="5" fill="#000000"/>
                        </pattern>
                      </defs>
                      <rect width="200" height="200" fill="url(#qr)"/>
                      <rect x="10" y="10" width="30" height="30" fill="#000000"/>
                      <rect x="160" y="10" width="30" height="30" fill="#000000"/>
                      <rect x="10" y="160" width="30" height="30" fill="#000000"/>
                      <circle cx="100" cy="100" r="25" fill="none" stroke="#000000" strokeWidth="2"/>
                      <text x="100" y="110" textAnchor="middle" fontSize="12" fill="#000000">
                        ฿{displayBooking.totalPrice}
                      </text>
                    </svg>
                  </div>
                  <p className="payment-qr-hint">
                    📸 สแกน QR Code ด้วยแอปพลิเคชัน PromptPay หรือธนาคารของคุณ
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Payment Information */}
          <div className="payment-info-section">
            <h3>ℹ️ ข้อมูลการชำระเงิน</h3>
            <div className="payment-info-box">
              <p>
                <strong>หมายเหตุ:</strong> นี่คือการจำลองการชำระเงิน เมื่อคลิก "ยืนยันการชำระเงิน" 
                ระบบจะอัพเดตสถานะการจองของคุณเป็น "ชำระแล้ว" และส่งการแจ้งเตือนไปยังเจ้าหน้าที่
              </p>
            </div>
          </div>
        </div>

        <div className="payment-modal-footer">
          <button
            type="button"
            className="payment-btn payment-btn-cancel"
            onClick={onClose}
            disabled={loading}
          >
            ยกเลิก
          </button>
          <button
            type="button"
            className="payment-btn payment-btn-primary"
            onClick={handleSimulatePayment}
            disabled={loading}
          >
            {loading ? '⏳ กำลังประมวลผล...' : '✅ ยืนยันการชำระเงิน'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default PaymentModal;