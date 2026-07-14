import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useSocket } from '../../hooks/useSocket';
import './NotificationsPage.css';

function NotificationsPage() {
  const [notifications, setNotifications] = useState([]);
  const [filteredNotifications, setFilteredNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState('all');
  const [user, setUser] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);

  const { socket } = useSocket(user?._id || user?.id);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;

    const handleNewNotification = (notification) => {
      setNotifications(prev => [notification, ...prev]);
      setUnreadCount(prev => prev + 1);
      applyFilter('all', [notification, ...notifications]);
    };

    socket.on('notification', handleNewNotification);

    return () => {
      socket.off('notification', handleNewNotification);
    };
  }, [socket, notifications]);

  const fetchNotifications = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setLoading(true);
    try {
      const response = await axios.get('http://localhost:3000/api/notifications', {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.data.success) {
        setNotifications(response.data.data.notifications);
        setUnreadCount(response.data.data.unreadCount);
        applyFilter(filter, response.data.data.notifications);
      }
    } catch (error) {
      console.error('Failed to fetch notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const applyFilter = (filterType, notifList) => {
    let filtered = notifList;

    if (filterType === 'approval') {
      filtered = notifList.filter(n => 
        n.type === 'pet_pending_approval' || 
        n.type === 'pet_approval_approved' || 
        n.type === 'pet_approval_rejected'
      );
    } else if (filterType === 'payment') {
      filtered = notifList.filter(n => 
        n.type === 'payment_received' || 
        n.type === 'payment_completed' || 
        n.type === 'payment_confirmed'
      );
    } else if (filterType === 'unread') {
      filtered = notifList.filter(n => !n.read);
    }

    setFilteredNotifications(filtered);
  };

  const handleFilterChange = (newFilter) => {
    setFilter(newFilter);
    applyFilter(newFilter, notifications);
  };

  const markAsRead = async (notificationId) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await axios.put(
        `http://localhost:3000/api/notifications/${notificationId}/read`,
        {},
        { headers: { 'Authorization': `Bearer ${token}` } }
      );

      if (response.data.success) {
        setNotifications(prev => {
          const updated = prev.map(notif =>
            notif._id === notificationId ? { ...notif, read: true } : notif
          );
          setUnreadCount(updated.filter(notif => !notif.read).length);
          applyFilter(filter, updated);
          return updated;
        });
      }
    } catch (error) {
      console.error('Failed to mark as read:', error);
    }
  };

  const markAllAsRead = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await axios.put(
        'http://localhost:3000/api/notifications/mark-all-read',
        {},
        { headers: { 'Authorization': `Bearer ${token}` } }
      );

      if (response.data.success) {
        setNotifications(prev => {
          const updated = prev.map(notif => ({ ...notif, read: true }));
          setUnreadCount(0);
          applyFilter(filter, updated);
          return updated;
        });
      }
    } catch (error) {
      console.error('Failed to mark all as read:', error);
    }
  };

  const deleteNotification = async (notificationId) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await axios.delete(
        `http://localhost:3000/api/notifications/${notificationId}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );

      if (response.data.success) {
        setNotifications(prev => {
          const updated = prev.filter(notif => notif._id !== notificationId);
          setUnreadCount(updated.filter(notif => !notif.read).length);
          applyFilter(filter, updated);
          return updated;
        });
      }
    } catch (error) {
      console.error('Failed to delete notification:', error);
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'pet_pending_approval':
        return '🐾';
      case 'pet_approval_approved':
        return '✅';
      case 'pet_approval_rejected':
        return '❌';
      case 'payment_received':
        return '💳';
      case 'payment_completed':
        return '💳';
      case 'payment_confirmed':
        return '✅';
      default:
        return '🔔';
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'pet_pending_approval':
        return 'notification-pending';
      case 'payment_received':
        return 'notification-payment';
      case 'pet_approval_approved':
        return 'notification-approved';
      case 'pet_approval_rejected':
        return 'notification-rejected';
      default:
        return 'notification-default';
    }
  };

  const formatTime = (date) => {
    const now = new Date();
    const notifDate = new Date(date);
    const diffMs = now - notifDate;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'เมื่อสักครู่';
    if (diffMins < 60) return `${diffMins} นาทีที่แล้ว`;
    if (diffHours < 24) return `${diffHours} ชั่วโมงที่แล้ว`;
    if (diffDays < 7) return `${diffDays} วันที่แล้ว`;
    return notifDate.toLocaleDateString('th-TH');
  };

  return (
    <div className="notifications-page">
      <div className="notifications-header">
        <div className="header-top">
          <h1>🔔 การแจ้งเตือน</h1>
          <div className="header-stats">
            <span className="unread-badge">ยังไม่อ่าน: {unreadCount}</span>
            {unreadCount > 0 && (
              <button className="mark-all-read-btn" onClick={markAllAsRead}>
                อ่านทั้งหมด
              </button>
            )}
          </div>
        </div>

        <div className="filter-buttons">
          <button
            className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => handleFilterChange('all')}
          >
            ทั้งหมด ({notifications.length})
          </button>
          <button
            className={`filter-btn ${filter === 'approval' ? 'active' : ''}`}
            onClick={() => handleFilterChange('approval')}
          >
            คำขอเพิ่มสัตว์ ({notifications.filter(n => n.type.includes('approval')).length})
          </button>
          <button
            className={`filter-btn ${filter === 'payment' ? 'active' : ''}`}
            onClick={() => handleFilterChange('payment')}
          >
            ชำระเงิน ({notifications.filter(n => n.type.includes('payment')).length})
          </button>
          <button
            className={`filter-btn ${filter === 'unread' ? 'active' : ''}`}
            onClick={() => handleFilterChange('unread')}
          >
            ยังไม่อ่าน ({unreadCount})
          </button>
        </div>
      </div>

      <div className="notifications-container">
        {loading && <div className="loading">กำลังโหลด...</div>}

        {!loading && filteredNotifications.length === 0 && (
          <div className="notifications-empty">
            <div className="empty-icon">📭</div>
            <p>ไม่มีการแจ้งเตือน</p>
          </div>
        )}

        {!loading && filteredNotifications.length > 0 && (
          <div className="notifications-list">
            {filteredNotifications.map(notification => (
              <div
                key={notification._id}
                className={`notification-item ${!notification.read ? 'unread' : ''} ${getNotificationColor(notification.type)}`}
                onClick={() => !notification.read && markAsRead(notification._id)}
              >
                <div className="notification-icon">
                  {getNotificationIcon(notification.type)}
                </div>
                <div className="notification-content">
                  <h3 className="notification-title">{notification.title}</h3>
                  <p className="notification-message">{notification.message}</p>
                  <div className="notification-footer">
                    <span className="notification-time">{formatTime(notification.createdAt)}</span>
                    {notification.relatedData?.pet && (
                      <span className="notification-detail">
                        🐾 {notification.relatedData.pet.name}
                      </span>
                    )}
                  </div>
                </div>
                <button
                  className="notification-delete"
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteNotification(notification._id);
                  }}
                  title="ลบ"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default NotificationsPage;
