import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import './AdditionalChargesPayment.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const AdditionalChargesPayment = () => {
  const { bookingId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState(null);
  const [pendingCharges, setPendingCharges] = useState([]);
  const [selectedMethod, setSelectedMethod] = useState('qr-promptpay');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    fetchBookingDetails();
  }, [bookingId]);

  const fetchBookingDetails = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await axios.get(`${API_BASE_URL}/api/bookings/${bookingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.data.success) {
        const bookingData = response.data.data.booking;
        setBooking(bookingData);
        
        const pending = bookingData.additionalCharges?.filter(c => c.status === 'pending') || [];
        setPendingCharges(pending);

        if (pending.length === 0) {
          setError('ไม่มีค่าบริการเพิ่มเติมที่ค้างชำระ');
        }
      }
    } catch (err) {
      console.error('Error fetching booking:', err);
      setError('ไม่สามารถโหลดข้อมูลการจองได้');
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    try {
      setSubmitting(true);
      setError('');
      const token = localStorage.getItem('token');

      const chargeIds = pendingCharges.map(c => c._id);
      
      const response = await axios.post(
        `${API_BASE_URL}/api/payments/additional-charges`,
        {
          bookingId: booking._id,
          chargeIds,
          method: selectedMethod,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (response.data.success) {
        setSuccess('✅ ชำระเงินสำเร็จ! กำลังกลับไปหน้าหลัก...');
        setTimeout(() => {
          navigate('/yourpets');
        }, 2000);
      }
    } catch (err) {
      console.error('Error processing payment:', err);
      setError(err.response?.data?.message || 'เกิดข้อผิดพลาดในการชำระเงิน');
    } finally {
      setSubmitting(false);
    }
  };

  const totalAmount = pendingCharges.reduce((sum, c) => sum + (c.amount || 0), 0);

  if (loading) {
    return (
      <div className="additional-charges-payment-container">
        <div className="loading-spinner">⏳ กำลังโหลด...</div>
      </div>
    );
  }

  if (error && !booking) {
    return (
      <div className="additional-charges-payment-container">
        <div className="error-box">
          <p>⚠️ {error}</p>
          <button onClick={() => navigate('/yourpets')} className="btn-back">
            กลับไปหน้าหลัก
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="additional-charges-payment-container">
      <div className="payment-card">
        <div className="payment-header">
          <h1>💳 ชำระค่าบริการเพิ่มเติม</h1>
          <button onClick={() => navigate('/yourpets')} className="btn-close">✕</button>
        </div>

        {error && (
          <div className="alert alert-error">
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div className="alert alert-success">
            {success}
          </div>
        )}

        <div className="booking-info">
          <h3>📋 ข้อมูลการจอง</h3>
          <div className="info-row">
            <span>สัตว์เลี้ยง:</span>
            <span>{booking?.pet?.name || 'N/A'} ({booking?.pet?.type === 'dog' ? 'สุนัข' : 'แมว'})</span>
          </div>
          <div className="info-row">
            <span>รหัสการจอง:</span>
            <span>#{booking?._id?.slice(-8).toUpperCase()}</span>
          </div>
        </div>

        <div className="charges-list">
          <h3>💎 รายการค่าบริการเพิ่มเติม</h3>
          {pendingCharges.map((charge, idx) => (
            <div key={idx} className="charge-item">
              <div className="charge-details">
                <div className="charge-reason">{charge.reason}</div>
                {charge.note && <div className="charge-note">{charge.note}</div>}
                {charge.createdBy && (
                  <div className="charge-meta">
                    เพิ่มโดย: {charge.createdBy.displayName || charge.createdBy.username || 'เจ้าหน้าที่'}
                  </div>
                )}
              </div>
              <div className="charge-amount">
                ฿{charge.amount?.toLocaleString('th-TH') || '0'}
              </div>
            </div>
          ))}
          <div className="charges-total">
            <span>ยอดรวมทั้งหมด:</span>
            <span className="total-amount">฿{totalAmount.toLocaleString('th-TH')}</span>
          </div>
        </div>

        <div className="payment-methods">
          <h3>💳 เลือกวิธีการชำระเงิน</h3>
          <div className="methods-grid">
            <label className={`method-card ${selectedMethod === 'qr-promptpay' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="method"
                value="qr-promptpay"
                checked={selectedMethod === 'qr-promptpay'}
                onChange={(e) => setSelectedMethod(e.target.value)}
              />
              <div className="method-content">
                <span className="method-icon">📱</span>
                <span className="method-name">QR PromptPay</span>
              </div>
            </label>

            <label className={`method-card ${selectedMethod === 'bank-transfer' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="method"
                value="bank-transfer"
                checked={selectedMethod === 'bank-transfer'}
                onChange={(e) => setSelectedMethod(e.target.value)}
              />
              <div className="method-content">
                <span className="method-icon">🏦</span>
                <span className="method-name">โอนธนาคาร</span>
              </div>
            </label>

            <label className={`method-card ${selectedMethod === 'credit-card' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="method"
                value="credit-card"
                checked={selectedMethod === 'credit-card'}
                onChange={(e) => setSelectedMethod(e.target.value)}
              />
              <div className="method-content">
                <span className="method-icon">💳</span>
                <span className="method-name">บัตรเครดิต</span>
              </div>
            </label>

            <label className={`method-card ${selectedMethod === 'cash' ? 'selected' : ''}`}>
              <input
                type="radio"
                name="method"
                value="cash"
                checked={selectedMethod === 'cash'}
                onChange={(e) => setSelectedMethod(e.target.value)}
              />
              <div className="method-content">
                <span className="method-icon">💵</span>
                <span className="method-name">เงินสด</span>
              </div>
            </label>
          </div>
        </div>

        {selectedMethod === 'qr-promptpay' && (
          <div className="qr-section">
            <div className="qr-placeholder">
              <svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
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
                  ฿{totalAmount}
                </text>
              </svg>
            </div>
            <p className="qr-hint">📸 สแกน QR Code ด้วยแอปพลิเคชัน PromptPay</p>
          </div>
        )}

        <div className="payment-footer">
          <button
            onClick={() => navigate('/yourpets')}
            className="btn-cancel"
            disabled={submitting}
          >
            ยกเลิก
          </button>
          <button
            onClick={handlePayment}
            className="btn-confirm"
            disabled={submitting || pendingCharges.length === 0}
          >
            {submitting ? '⏳ กำลังประมวลผล...' : `✅ ยืนยันชำระเงิน ฿${totalAmount.toLocaleString('th-TH')}`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AdditionalChargesPayment;
