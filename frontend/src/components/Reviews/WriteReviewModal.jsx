import React, { useState, useEffect } from 'react';
import './WriteReviewModal.css';

function WriteReviewModal({ isOpen, onClose, onSubmit, user, loading, error: propsError }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (propsError) {
      setError(propsError);
    }
  }, [propsError]);

  useEffect(() => {
    if (!isOpen) {
      setRating(0);
      setComment('');
      setError('');
    }
  }, [isOpen]);

  const getValidAvatar = (avatar) => {
    if (!avatar) return { type: 'emoji', value: '👤' };
    if (avatar.startsWith('data:image')) {
      return { type: 'image', value: avatar };
    }
    if (avatar.length > 2) return { type: 'emoji', value: '👤' };
    return { type: 'emoji', value: avatar };
  };

  const handleRatingClick = (star) => {
    setRating(star);
    setError('');
  };

  const handleCommentChange = (e) => {
    const text = e.target.value;
    if (text.length <= 500) {
      setComment(text);
      setError('');
    }
  };

  const handleSubmit = async () => {
    if (!rating) {
      setError('กรุณาเลือกคะแนน');
      return;
    }

    if (comment.trim().length < 10) {
      setError('ความเห็นต้องมีความยาวอย่างน้อย 10 ตัวอักษร');
      return;
    }

    try {
      await onSubmit({ rating, comment });
      setRating(0);
      setComment('');
      setError('');
      onClose();
    } catch (err) {
      setError(err.message || 'เกิดข้อผิดพลาดในการส่งรีวิว');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>✍️ เขียนรีวิวของคุณ</h2>
          <button className="close-button" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          {error && <div className="error-message" style={{marginBottom: '16px'}}>{error}</div>}
          
          <div className="user-section">
            <div className="user-avatar">
              {(() => {
                const avatar = getValidAvatar(user?.avatar);
                return avatar.type === 'image' ? (
                  <img src={avatar.value} alt={user?.displayName} className="avatar-img" />
                ) : (
                  avatar.value
                );
              })()}
            </div>
            <p className="user-name">{user?.displayName || user?.username || 'Anonymous'}</p>
          </div>

          <div className="rating-section">
            <label>เลือกคะแนน</label>
            <div className="star-rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  className={`star ${rating >= star ? 'active' : ''}`}
                  onClick={() => handleRatingClick(star)}
                >
                  ⭐
                </button>
              ))}
            </div>
            <p className="rating-text">
              {rating ? `คุณให้คะแนน ${rating} ดาว` : 'กรุณาเลือกคะแนน'}
            </p>
          </div>

          <div className="comment-section">
            <label htmlFor="comment-textarea">ความเห็นของคุณ</label>
            <textarea
              id="comment-textarea"
              className="comment-textarea"
              placeholder="แชร์ประสบการณ์ของคุณ..."
              value={comment}
              onChange={handleCommentChange}
              rows="5"
            />
            <p className="character-count">
              {comment.length}/500 ตัวอักษร
            </p>
          </div>
        </div>

        <div className="modal-footer">
          <button 
            className="cancel-button"
            onClick={onClose}
            disabled={loading}
          >
            ยกเลิก
          </button>
          <button 
            className="submit-button"
            onClick={handleSubmit}
            disabled={loading || !rating || comment.trim().length < 10}
          >
            {loading ? 'กำลังส่ง...' : 'โพสต์รีวิว 🚀'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default WriteReviewModal;
