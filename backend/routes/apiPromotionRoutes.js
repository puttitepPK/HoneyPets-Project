const express = require('express');
const router = express.Router();
const { authenticateToken, authorizeRole } = require('../middleware/authMiddleware');
const Promotion = require('../models/Promotion');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Notification = require('../models/Notification');
const { emitToUsers } = require('../socketConfig');

// 1
router.get('/active', authenticateToken, async (req, res) => {
  try {
    const promotions = await Promotion.findActivePromotions();
    res.json({
      success: true,
      data: { promotions }
    });
  } catch (error) {
    console.error('Error fetching active promotions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch promotions' });
  }
});

// 2
router.get('/user/available', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId;

    console.log('Fetching promotions for user:', userId);

    const promotions = await Promotion.find({
      isActive: true,
      expirationDate: { $gt: new Date() },
      'assignedUsers': {
        $elemMatch: {
          userId: userId,
          isUsed: false
        }
      }
    }).select('name type discountPercentage expirationDate assignedUsers').lean();

    console.log('Found promotions:', promotions.length);

    const formattedPromotions = promotions.map(promo => {
      const userAssignment = promo.assignedUsers.find(
        u => u.userId.toString() === userId.toString()
      );

      return {
        _id: promo._id,
        name: promo.name,
        type: promo.type,
        discountPercentage: promo.discountPercentage,
        expirationDate: promo.expirationDate,
        assignedAt: userAssignment?.assignedAt,
        isUsed: userAssignment?.isUsed || false,
        daysLeft: Math.ceil(
          (new Date(promo.expirationDate) - new Date()) / (1000 * 60 * 60 * 24)
        )
      };
    });

    res.json({
      success: true,
      data: {
        promotions: formattedPromotions,
        count: formattedPromotions.length
      }
    });
  } catch (error) {
    console.error('Error fetching user promotions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch promotions', error: error.message });
  }
});

// 3
router.get('/admin/all', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { search, status } = req.query;
    let query = {};

    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    if (status === 'active') {
      query.isActive = true;
      query.expirationDate = { $gt: new Date() };
    } else if (status === 'expired') {
      query.expirationDate = { $lt: new Date() };
    }

    const promotions = await Promotion.find(query)
      .populate('createdBy', 'displayName email')
      .sort({ createdAt: -1 });

    const enrichedPromotions = promotions.map(promo => ({
      ...promo.toObject(),
      usersCount: promo.assignedUsers.length,
      usedCount: promo.assignedUsers.filter(u => u.isUsed).length,
      isExpired: promo.isExpired(),
      remainingDays: Math.ceil((promo.expirationDate - new Date()) / (1000 * 60 * 60 * 24))
    }));

    res.json({
      success: true,
      data: { promotions: enrichedPromotions }
    });
  } catch (error) {
    console.error('Error fetching promotions:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch promotions' });
  }
});

// 4
router.get('/:promotionId', authenticateToken, async (req, res) => {
  try {
    const promotion = await Promotion.findById(req.params.promotionId)
      .populate('createdBy', 'displayName email')
      .populate('assignedUsers.userId', 'username email displayName');

    if (!promotion) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }

    res.json({
      success: true,
      data: { promotion }
    });
  } catch (error) {
    console.error('Error fetching promotion:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch promotion' });
  }
});

// 5
router.post('/create', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { name, discountPercentage, expirationDate, description, type } = req.body;

    if (!name || !discountPercentage || !expirationDate) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, discountPercentage, expirationDate'
      });
    }

    if (discountPercentage < 1 || discountPercentage > 100) {
      return res.status(400).json({
        success: false,
        message: 'Discount percentage must be between 1 and 100'
      });
    }

    const expiryDate = new Date(expirationDate);
    if (expiryDate < new Date()) {
      return res.status(400).json({
        success: false,
        message: 'Expiration date must be in the future'
      });
    }

    const existingPromotion = await Promotion.findOne({ name });
    if (existingPromotion) {
      return res.status(400).json({
        success: false,
        message: 'Promotion with this name already exists'
      });
    }

    const promotion = new Promotion({
      name,
      discountPercentage,
      expirationDate: expiryDate,
      description,
      type: type || 'custom',
      createdBy: req.user.userId,
      isActive: true
    });

    await promotion.save();

    res.status(201).json({
      success: true,
      message: 'Promotion created successfully',
      data: { promotion }
    });
  } catch (error) {
    console.error('Error creating promotion:', error);
    res.status(500).json({ success: false, message: 'Failed to create promotion' });
  }
});

// 6
router.put('/:promotionId', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const promotion = await Promotion.findById(req.params.promotionId);
    if (!promotion) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }

    if (promotion.currentUsageCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot edit promotion that has already been used'
      });
    }

    const { name, discountPercentage, expirationDate, description, isActive } = req.body;

    if (name && name !== promotion.name) {
      const existing = await Promotion.findOne({ name });
      if (existing) {
        return res.status(400).json({
          success: false,
          message: 'Promotion with this name already exists'
        });
      }
      promotion.name = name;
    }

    if (discountPercentage !== undefined) {
      if (discountPercentage < 1 || discountPercentage > 100) {
        return res.status(400).json({
          success: false,
          message: 'Discount percentage must be between 1 and 100'
        });
      }
      promotion.discountPercentage = discountPercentage;
    }

    if (expirationDate) {
      const expiryDate = new Date(expirationDate);
      if (expiryDate < new Date()) {
        return res.status(400).json({
          success: false,
          message: 'Expiration date must be in the future'
        });
      }
      promotion.expirationDate = expiryDate;
    }

    if (description !== undefined) {
      promotion.description = description;
    }

    if (isActive !== undefined) {
      promotion.isActive = isActive;
    }

    await promotion.save();

    res.json({
      success: true,
      message: 'Promotion updated successfully',
      data: { promotion }
    });
  } catch (error) {
    console.error('Error updating promotion:', error);
    res.status(500).json({ success: false, message: 'Failed to update promotion' });
  }
});

// 7
router.delete('/:promotionId', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const promotion = await Promotion.findById(req.params.promotionId);
    if (!promotion) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }

    if (promotion.currentUsageCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete promotion that has been used'
      });
    }

    await Promotion.deleteOne({ _id: req.params.promotionId });

    res.json({
      success: true,
      message: 'Promotion deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting promotion:', error);
    res.status(500).json({ success: false, message: 'Failed to delete promotion' });
  }
});

// 8
router.post('/:promotionId/send', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { userIds } = req.body;

    if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please select at least one customer'
      });
    }

    const promotion = await Promotion.findById(req.params.promotionId);
    if (!promotion) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }

    for (const userId of userIds) {
      await promotion.assignToUser(userId);
      
      const notification = new Notification({
        user: userId,
        type: 'promotion',
        title: `🎉 ${promotion.name}`,
        message: `ได้รับโปรโมชั่น ${promotion.name} ส่วนลด ${promotion.discountPercentage}% จนถึง ${new Date(promotion.expirationDate).toLocaleDateString('th-TH')}`,
        priority: 'high'
      });
      await notification.save();
      
      emitToUsers([userId], 'notification', {
        notification: {
          _id: notification._id,
          type: notification.type,
          title: notification.title,
          message: notification.message,
          priority: notification.priority,
          createdAt: notification.createdAt
        }
      });
    }

    await promotion.save();

    res.json({
      success: true,
      message: `Promotion sent to ${userIds.length} customer(s)`,
      data: { promotion }
    });
  } catch (error) {
    console.error('Error sending promotion:', error);
    res.status(500).json({ success: false, message: 'Failed to send promotion' });
  }
});

// 9
router.post('/:promotionId/use', authenticateToken, async (req, res) => {
  try {
    const { bookingId } = req.body;
    const userId = req.user.userId;

    if (!bookingId) {
      return res.status(400).json({
        success: false,
        message: 'Booking ID is required'
      });
    }

    const promotion = await Promotion.findById(req.params.promotionId);
    if (!promotion) {
      return res.status(404).json({ success: false, message: 'Promotion not found' });
    }

    if (!promotion.isValidForUser(userId)) {
      return res.status(400).json({
        success: false,
        message: 'This promotion is not valid for you'
      });
    }

    if (promotion.totalUsageLimit && promotion.currentUsageCount >= promotion.totalUsageLimit) {
      return res.status(400).json({
        success: false,
        message: 'Promotion has reached its usage limit'
      });
    }

    await promotion.usePromotion(userId, bookingId);

    res.json({
      success: true,
      message: 'Promotion applied successfully',
      data: { promotion }
    });
  } catch (error) {
    console.error('Error using promotion:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// 10
router.get('/admin/customers/list', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const { search } = req.query;
    let query = { role: 'user' };

    if (search) {
      query.$or = [
        { username: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { displayName: { $regex: search, $options: 'i' } }
      ];
    }

    const customers = await User.find(query)
      .select('_id username displayName email phone')
      .limit(50);

    res.json({
      success: true,
      data: { customers }
    });
  } catch (error) {
    console.error('Error fetching customers:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch customers' });
  }
});

module.exports = router;
