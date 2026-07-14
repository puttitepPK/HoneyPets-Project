import React from 'react';
import './ReviewHeader.css';

function ReviewHeader({ averageRating, totalReviews }) {
  return (
    <div className="review-header">
      <h2 className="review-title">🌟 รีวิวและความคิดเห็น</h2>
      <div className="review-stats">
        <span className="rating">⭐ {parseFloat(averageRating).toFixed(1)} ดาวเฉลี่ย</span>
        <span className="separator">•</span>
        <span className="total">จาก {totalReviews} รีวิว</span>
      </div>
    </div>
  );
}

export default ReviewHeader;
