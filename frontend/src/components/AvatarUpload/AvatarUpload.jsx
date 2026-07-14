import React, { useState } from 'react';
import authAPI from '../../services/authAPI';
import './AvatarUpload.css';

function AvatarUpload({ currentAvatar, onAvatarChange, userName }) {
  const [preview, setPreview] = useState(currentAvatar);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const isValidImage = (str) => {
    return str && str.startsWith('data:image') && str.length < 5 * 1024 * 1024;
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('กรุณาเลือกไฟล์รูปภาพเท่านั้น');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('ขนาดรูปภาพใหญ่เกินไป (สูงสุด 5MB)');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64String = event.target.result;
      setPreview(base64String);
      setError(null);
      setSuccess(false);
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async () => {
    if (!preview || !isValidImage(preview)) {
      setError('กรุณาเลือกรูปภาพที่ถูกต้อง');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const user = await authAPI.uploadAvatar(preview);
      setSuccess(true);
      
      localStorage.setItem('user', JSON.stringify(user));
      onAvatarChange(user.avatar);
      
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      setError(err.message || 'ไม่สามารถอัพโหลดรูปภาพได้');
    } finally {
      setLoading(false);
    }
  };

  const displayAvatar = preview || '👤';

  return (
    <div className="avatar-upload-container">
      <div className="avatar-preview">
        {isValidImage(displayAvatar) ? (
          <img src={displayAvatar} alt={userName} className="avatar-image" />
        ) : (
          <div className="avatar-emoji">{displayAvatar}</div>
        )}
      </div>

      <div className="avatar-upload-section">
        <label htmlFor="avatar-input" className="avatar-label">
          เลือกรูปภาพ
        </label>
        <input
          id="avatar-input"
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          disabled={loading}
          className="avatar-input"
        />

        <button
          className="upload-button"
          onClick={handleUpload}
          disabled={loading || !preview}
        >
          {loading ? 'กำลังอัพโหลด...' : 'อัพโหลดรูปภาพ'}
        </button>

        {error && <div className="error-message">{error}</div>}
        {success && <div className="success-message">อัพโหลดรูปภาพสำเร็จ! ✓</div>}
      </div>
    </div>
  );
}

export default AvatarUpload;
