const express = require("express");
const router = express.Router();
const { authenticateToken } = require("../middleware/authMiddleware");
const Notification = require('../models/Notification');

// Get user notifications
// 1
router.get("/", authenticateToken, async (req, res) => {
  try {
    const notifications = await Notification.find({ user: req.user.userId })
      .populate('relatedData.pet', 'name type')
      .populate('relatedData.booking')
      .populate('relatedData.payment')
      .sort({ createdAt: -1 })
      .limit(20);
    
    const unreadCount = await Notification.countDocuments({ 
      user: req.user.userId, 
      read: false 
    });
    
    res.json({
      success: true,
      data: { 
        notifications,
        unreadCount 
      }
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ success: false, message: "Failed to fetch notifications" });
  }
});

// Mark notification as read
// 2
router.put("/:notificationId/read", authenticateToken, async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, user: req.user.userId },
      { read: true },
      { new: true }
    );
    
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    
    res.json({
      success: true,
      data: { notification }
    });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    res.status(500).json({ success: false, message: "Failed to update notification" });
  }
});

// Mark all notifications as read
// 3
router.put("/mark-all-read", authenticateToken, async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user.userId, read: false },
      { read: true }
    );
    
    res.json({
      success: true,
      message: "All notifications marked as read"
    });
  } catch (error) {
    console.error('Error marking all as read:', error);
    res.status(500).json({ success: false, message: "Failed to update notifications" });
  }
});

// Delete notification
// 4
router.delete("/:notificationId", authenticateToken, async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.notificationId,
      user: req.user.userId
    });
    
    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }
    
    res.json({
      success: true,
      message: "Notification deleted successfully"
    });
  } catch (error) {
    console.error('Error deleting notification:', error);
    res.status(500).json({ success: false, message: "Failed to delete notification" });
  }
});

module.exports = router;