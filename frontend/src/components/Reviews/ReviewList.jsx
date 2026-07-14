import React from 'react';
import ReviewCard from './ReviewCard';
import './ReviewList.css';

function ReviewList({ reviews, loading, onHelpful, onReport, onLoadMore, hasMore }) {
  if (loading) {
    return <div className="reviews-loading">กำลังโหลดรีวิว...</div>;
  }

  if (reviews.length === 0) {
    return <div className="reviews-empty">ยังไม่มีรีวิวสำหรับบริการนี้</div>;
  }

  return (
    <div className="review-list-container">
      {reviews.map((review) => (
        <ReviewCard
          key={review._id}
          review={review}
          onHelpful={onHelpful}
          onReport={onReport}
        />
      ))}

      {hasMore && (
        <button className="load-more-button" onClick={onLoadMore}>
          โหลดรีวิวเพิ่ม 🔄
        </button>
      )}
    </div>
  );
}

export default ReviewList;
