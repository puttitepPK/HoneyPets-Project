import React, { useState, useEffect } from 'react';
import WriteReviewModal from './WriteReviewModal';
import reviewAPI from '../../services/reviewAPI';
import './ReviewSection.css';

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

function ReviewFilters({ sort, filter, onSortChange, onFilterChange }) {
  return (
    <div className="review-filters">
      <div className="filter-group">
        <label htmlFor="sort-select">เรียงลำดับ:</label>
        <select 
          id="sort-select"
          className="filter-select"
          value={sort}
          onChange={(e) => onSortChange(e.target.value)}
        >
          <option value="newest">ใหม่สุด</option>
          <option value="rating-high">ดาวสูงสุด</option>
          <option value="rating-low">ดาวต่ำสุด</option>
          <option value="helpful">มีประโยชน์สุด</option>
        </select>
      </div>

      <div className="filter-group">
        <label htmlFor="filter-select">ตัวกรอง:</label>
        <select 
          id="filter-select"
          className="filter-select"
          value={filter}
          onChange={(e) => onFilterChange(e.target.value)}
        >
          <option value="all">ทั้งหมด</option>
          <option value="5">5⭐</option>
          <option value="4">4⭐</option>
          <option value="3">3⭐</option>
          <option value="2">2⭐</option>
          <option value="1">1⭐</option>
        </select>
      </div>
    </div>
  );
}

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

  const getValidAvatar = (avatar) => {
    if (!avatar) return { type: 'emoji', value: '👤' };
    if (avatar.startsWith('data:image')) {
      return { type: 'image', value: avatar };
    }
    if (avatar.length > 2) return { type: 'emoji', value: '👤' };
    return { type: 'emoji', value: avatar };
  };

  const userAvatar = getValidAvatar(review.user?.avatar);

  return (
    <div className="review-card">
      <div className="review-card-header">
        <div className="user-info">
          <div className="user-avatar">
            {userAvatar.type === 'image' ? (
              <img src={userAvatar.value} alt={review.user?.displayName} className="avatar-img" />
            ) : (
              userAvatar.value
            )}
          </div>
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

function ReviewSection({ serviceId }) {
  const [reviews, setReviews] = useState([]);
  const [averageRating, setAverageRating] = useState(0);
  const [totalReviews, setTotalReviews] = useState(0);
  const [sort, setSort] = useState('newest');
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);
  const [modalError, setModalError] = useState(null);

  const LIMIT = 10;

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch (err) {
        console.error('Error parsing user:', err);
      }
    }
  }, []);

  useEffect(() => {
    if (serviceId) {
      fetchReviews();
    }
  }, [serviceId, sort, filter]);

  const fetchReviews = async (pageNum = 1) => {
    if (!serviceId) return;
    
    try {
      setLoading(true);
      setError(null);
      const data = await reviewAPI.getReviews(serviceId, {
        sort,
        filter: filter === 'all' ? undefined : filter,
        page: pageNum,
        limit: LIMIT
      });

      if (pageNum === 1) {
        setReviews(data.reviews || []);
      } else {
        setReviews(prev => [...prev, ...(data.reviews || [])]);
      }

      setAverageRating(data.averageRating || 0);
      setTotalReviews(data.totalReviews || 0);
      setPage(pageNum);
      setHasMore(data.pagination?.pages > pageNum);
    } catch (error) {
      console.error('Error fetching reviews:', error);
      setError('ไม่สามารถโหลดรีวิวได้');
      setReviews([]);
    } finally {
      setLoading(false);
    }
  };

  const handleLoadMore = () => {
    fetchReviews(page + 1);
  };

  const handleSortChange = (newSort) => {
    setSort(newSort);
    setPage(1);
  };

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    setPage(1);
  };

  const handleWriteReview = async (data) => {
    if (!user) {
      window.location.href = '/login';
      return;
    }

    try {
      setModalError(null);
      await reviewAPI.createReview(serviceId, data);
      setModalOpen(false);
      setModalError(null);
      fetchReviews(1);
    } catch (error) {
      setModalError(error.message || 'ไม่สามารถสร้างรีวิวได้');
      console.error('Error creating review:', error);
    }
  };

  const handleHelpful = async (reviewId) => {
    if (!user) {
      window.location.href = '/login';
      return;
    }

    try {
      await reviewAPI.markHelpful(reviewId);
      fetchReviews(1);
    } catch (error) {
      console.error('Error marking helpful:', error);
    }
  };

  const handleReport = async (reviewId) => {
    if (!user) {
      window.location.href = '/login';
      return;
    }

    const reason = prompt('กรุณาระบุเหตุผลในการรายงาน:');
    if (reason) {
      try {
        await reviewAPI.reportReview(reviewId, reason);
        alert('ขอบคุณที่รายงาน เราจะตรวจสอบเร็ว ๆ นี้');
      } catch (error) {
        console.error('Error reporting review:', error);
      }
    }
  };

  const handleOpenModal = () => {
    if (!user) {
      window.location.href = '/login';
      return;
    }
    setModalOpen(true);
  };

  return (
    <div className="review-section">
      <ReviewHeader averageRating={averageRating} totalReviews={totalReviews} />

      {!modalOpen && (
        <div className="write-review-button-container">
          <button 
            className="write-review-button"
            onClick={handleOpenModal}
          >
            ✍️ เขียนรีวิวของคุณ 📝
          </button>
          {!user && (
            <p className="login-prompt">เข้าสู่ระบบเพื่อเขียนรีวิว</p>
          )}
        </div>
      )}

      {error && (
        <div className="error-banner">
          {error}
        </div>
      )}

      <ReviewFilters
        sort={sort}
        filter={filter}
        onSortChange={handleSortChange}
        onFilterChange={handleFilterChange}
      />

      <ReviewList
        reviews={reviews}
        loading={loading}
        onHelpful={handleHelpful}
        onReport={handleReport}
        onLoadMore={handleLoadMore}
        hasMore={hasMore}
      />

      <WriteReviewModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setModalError(null);
        }}
        onSubmit={handleWriteReview}
        user={user}
        loading={loading}
        error={modalError}
      />
    </div>
  );
}

export default ReviewSection;
