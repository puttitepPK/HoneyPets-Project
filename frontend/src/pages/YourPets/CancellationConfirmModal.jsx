import React, { useState } from 'react';
import axios from 'axios';
import './CancellationConfirmModal.css';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const CancellationConfirmModal = ({ isOpen, onClose, booking, refundInfo, onCancellationSuccess }) => {
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refundBaseAmount = (() => {
    if (refundInfo && typeof refundInfo.baseAmount === 'number' && !Number.isNaN(refundInfo.baseAmount)) {
      return refundInfo.baseAmount;
    }
    if (typeof booking?.finalPrice === 'number' && !Number.isNaN(booking.finalPrice)) {
      return booking.finalPrice;
    }
    if (
      booking?.payment &&
      typeof booking.payment === 'object' &&
      typeof booking.payment.amount === 'number' &&
      !Number.isNaN(booking.payment.amount)
    ) {
      return booking.payment.amount;
    }
    if (typeof booking?.totalPrice === 'number' && !Number.isNaN(booking.totalPrice)) {
      return booking.totalPrice;
    }
    return 0;
  })();

  const refundPercentage = typeof refundInfo?.percentage === 'number' ? refundInfo.percentage : 0;
  const refundAmount = typeof refundInfo?.amount === 'number' && !Number.isNaN(refundInfo.amount)
    ? refundInfo.amount
    : Math.round((refundBaseAmount * refundPercentage) / 100);
  const refundDaysRemaining = typeof refundInfo?.daysRemaining === 'number' ? refundInfo.daysRemaining : 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Please provide a reason for cancellation');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `${API_BASE_URL}/api/bookings/${booking._id}/request-cancellation`,
        { reason: reason.trim() },
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.data.success) {
        onCancellationSuccess();
        onClose();
      } else {
        setError(response.data.message || 'Failed to submit cancellation request');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'An error occurred while submitting cancellation request');
      console.error('Cancellation error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="cancellation-modal-overlay">
      <div className="cancellation-modal-container">
        <div className="cancellation-modal-header">
          <h2>📋 Cancellation Request</h2>
          <button
            className="cancellation-modal-close"
            onClick={onClose}
            disabled={loading}
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="cancellation-form">
          <div className="cancellation-form-body">
            {/* Pet & Booking Info */}
            <div className="cancellation-info-section">
              <div className="info-row">
                <span className="info-label">Pet:</span>
                <span className="info-value">{booking.pet?.name || 'N/A'}</span>
              </div>
              <div className="info-row">
                <span className="info-label">Check-in:</span>
                <span className="info-value">
                  {booking.checkInDate ? new Date(booking.checkInDate).toLocaleDateString('th-TH') : 'N/A'}
                </span>
              </div>
            </div>

            {/* Refund Information */}
            {refundInfo && (
              <div className="refund-details-section">
                <h3>Refund Details</h3>
                <div className="refund-details-box">
                  <div className="detail-row">
                    <span>Amount Paid:</span>
                    <span>฿{refundBaseAmount.toLocaleString('th-TH')}</span>
                  </div>
                  <div className="detail-row">
                    <span>Refund Percentage:</span>
                    <span>{refundPercentage}%</span>
                  </div>
                  <div className="detail-row refund-amount-row">
                    <span>Refund Amount:</span>
                    <span className="refund-amount">฿{refundAmount.toLocaleString('th-TH')}</span>
                  </div>
                  <div className="detail-row">
                    <span>Days Before:</span>
                    <span>{Math.max(refundDaysRemaining, 0)} days</span>
                  </div>
                </div>
              </div>
            )}

            {/* Reason Section */}
            <div className="cancellation-reason-section">
              <label className="reason-label">Reason for Cancellation *</label>
              <textarea
                className="reason-textarea"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Please provide a reason for cancellation..."
                rows="4"
                disabled={loading}
              />
            </div>

            {/* Warning Message */}
            <div className="cancellation-warning">
              <p>⚠️ Your cancellation request will be submitted to admin for approval. You will receive a notification once approved or rejected.</p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="error-message">
                {error}
              </div>
            )}
          </div>

          <div className="cancellation-modal-footer">
            <button
              type="button"
              className="btn-cancel-action"
              onClick={onClose}
              disabled={loading}
            >
              Keep Booking
            </button>
            <button
              type="submit"
              className="btn-confirm-cancel"
              disabled={loading || !reason.trim()}
            >
              {loading ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CancellationConfirmModal;
