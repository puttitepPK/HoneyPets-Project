import React from 'react';
import './ReviewCard.css';

function ReviewCard({ review, onHelpful, onReport }) {
  const formatDate = (date) => {
    const now = new Date();
    const reviewDate = new Date(date);
    const diffInSeconds = Math.floor((now - reviewDate) / 1000);
    
    if (diffInSeconds < 60) return 'เมื่อสักครู่';
    if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)} นาทีที่แล้ว`;
    if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)} ชั่วโมงที่แล้ว`;
    if (diffInSeconds < 604800) return `${Math.floor(diffInSeconds / 86400)} วันที่แล้ว`;
    return reviewDate.toLocaleDateString('th-TH');
  };

  const renderStars = (rating) => {
    return '⭐'.repeat(rating) + '☆'.repeat(5 - rating);
  };

  const userAvatar = review.user?.avatar || '👤';

  return (
    <div className="review-card">
      <div className="review-header">
        <div className="user-info">
          <div className="user-avatar">{userAvatar}</div>
          <div className="user-details">
            <p className="user-name">{review.user?.displayName || review.user?.username || 'Anonymous'}</p>
            <p className="review-date">{formatDate(review.createdAt)}</p>
          </div>
        </div>
        {review.isVerifiedCustomer && (
          <span className="verified-badge">✓ ใช้บริการจริง</span>
        )}
      </div>

      <div className="review-rating">
        <span className="stars">{renderStars(review.rating)}</span>
        <span className="rating-text">{review.rating} ดาว</span>
      </div>

      <p className="review-comment">{review.comment}</p>

      <div className="review-actions">
        <button 
          className="helpful-button"
          onClick={() => onHelpful(review._id)}
        >
          👍 ถูกใจ {review.helpfulCount} คน
        </button>
        <button 
          className="report-button"
          onClick={() => onReport(review._id)}
        >
          [รายงาน]
        </button>
      </div>
    </div>
  );
}

export default ReviewCard;
