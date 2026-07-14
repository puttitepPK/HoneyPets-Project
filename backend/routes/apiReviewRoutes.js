const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/authMiddleware');
const ServiceReview = require('../models/ServiceReview');
const Booking = require('../models/Booking');

// 1
router.get('/:serviceId', async (req, res) => {
  try {
    const { serviceId } = req.params;
    const { sort = 'newest', filter, page = 1, limit = 10 } = req.query;
    
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;
    
    const queryFilter = {
      service: serviceId,
      isHidden: false
    };
    
    if (filter && filter !== 'all') {
      queryFilter.rating = parseInt(filter);
    }
    
    let sortOption = { createdAt: -1 };
    if (sort === 'rating-high') {
      sortOption = { rating: -1, createdAt: -1 };
    } else if (sort === 'rating-low') {
      sortOption = { rating: 1, createdAt: -1 };
    } else if (sort === 'helpful') {
      sortOption = { helpfulCount: -1, createdAt: -1 };
    }
    
    const reviews = await ServiceReview.find(queryFilter)
      .populate('user', 'username displayName avatar')
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum);
    
    const totalReviews = await ServiceReview.countDocuments(queryFilter);
    
    const allReviewsForStats = await ServiceReview.find({
      service: serviceId,
      isHidden: false
    });
    
    const averageRating = allReviewsForStats.length > 0
      ? (allReviewsForStats.reduce((sum, r) => sum + r.rating, 0) / allReviewsForStats.length).toFixed(1)
      : 0;
    
    const ratingDistribution = {
      5: allReviewsForStats.filter(r => r.rating === 5).length,
      4: allReviewsForStats.filter(r => r.rating === 4).length,
      3: allReviewsForStats.filter(r => r.rating === 3).length,
      2: allReviewsForStats.filter(r => r.rating === 2).length,
      1: allReviewsForStats.filter(r => r.rating === 1).length
    };
    
    res.json({
      success: true,
      data: {
        reviews,
        totalReviews,
        averageRating: parseFloat(averageRating),
        ratingDistribution,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total: totalReviews,
          pages: Math.ceil(totalReviews / limitNum)
        }
      }
    });
  } catch (error) {
    console.error('Error fetching reviews:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch reviews'
    });
  }
});

// 2
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { serviceId, rating, comment } = req.body;
    const userId = req.user.userId;
    
    if (!serviceId || !rating || !comment) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: serviceId, rating, comment'
      });
    }
    
    if (rating < 1 || rating > 5) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }
    
    if (comment.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Comment must be at least 10 characters'
      });
    }
    
    const existingReview = await ServiceReview.findOne({
      user: userId,
      service: serviceId
    });
    
    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this service'
      });
    }
    
    let isVerifiedCustomer = false;
    try {
      const booking = await Booking.findOne({
        customer: userId,
        service: serviceId,
        status: { $in: ['completed', 'paid'] }
      });
      isVerifiedCustomer = !!booking;
    } catch (err) {
      console.error('Error checking booking history:', err);
    }
    
    const newReview = new ServiceReview({
      user: userId,
      service: serviceId,
      rating: parseInt(rating),
      comment: comment.trim(),
      isVerifiedCustomer
    });
    
    await newReview.save();
    await newReview.populate('user', 'username displayName avatar');
    
    res.status(201).json({
      success: true,
      message: 'Review created successfully',
      data: { review: newReview }
    });
  } catch (error) {
    console.error('Error creating review:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create review'
    });
  }
});

// 3
router.put('/:reviewId', authenticateToken, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.userId;
    
    const review = await ServiceReview.findById(reviewId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }
    
    if (review.user.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own reviews'
      });
    }
    
    if (!review.canEdit(userId)) {
      return res.status(400).json({
        success: false,
        message: 'You can only edit reviews within 24 hours of creation'
      });
    }
    
    if (rating && (rating < 1 || rating > 5)) {
      return res.status(400).json({
        success: false,
        message: 'Rating must be between 1 and 5'
      });
    }
    
    if (comment && comment.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Comment must be at least 10 characters'
      });
    }
    
    if (rating) review.rating = parseInt(rating);
    if (comment) review.comment = comment.trim();
    review.editedAt = new Date();
    
    await review.save();
    await review.populate('user', 'username displayName avatar');
    
    res.json({
      success: true,
      message: 'Review updated successfully',
      data: { review }
    });
  } catch (error) {
    console.error('Error updating review:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update review'
    });
  }
});

// 4
router.delete('/:reviewId', authenticateToken, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.userId;
    
    const review = await ServiceReview.findById(reviewId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }
    
    if (review.user.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own reviews'
      });
    }
    
    if (!review.canEdit(userId)) {
      return res.status(400).json({
        success: false,
        message: 'You can only delete reviews within 24 hours of creation'
      });
    }
    
    await ServiceReview.findByIdAndDelete(reviewId);
    
    res.json({
      success: true,
      message: 'Review deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting review:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete review'
    });
  }
});

// 5
router.post('/:reviewId/helpful', authenticateToken, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user.userId;
    
    const review = await ServiceReview.findById(reviewId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }
    
    await review.markAsHelpful(userId);
    
    res.json({
      success: true,
      message: 'Helpful status updated',
      data: {
        helpfulCount: review.helpfulCount,
        isHelpful: review.helpfulBy.includes(userId)
      }
    });
  } catch (error) {
    console.error('Error updating helpful status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update helpful status'
    });
  }
});

// 6
router.post('/:reviewId/report', authenticateToken, async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { reason } = req.body;
    const userId = req.user.userId;
    
    if (!reason) {
      return res.status(400).json({
        success: false,
        message: 'Report reason is required'
      });
    }
    
    const review = await ServiceReview.findById(reviewId);
    
    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }
    
    await review.reportReview(userId, reason);
    
    res.json({
      success: true,
      message: 'Review reported successfully',
      data: {
        reported: review.isReported,
        reportCount: review.reportedBy.length
      }
    });
  } catch (error) {
    console.error('Error reporting review:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to report review'
    });
  }
});

// 7
router.get('/stats/:serviceId', async (req, res) => {
  try {
    const { serviceId } = req.params;
    
    const reviews = await ServiceReview.find({
      service: serviceId,
      isHidden: false
    });
    
    const averageRating = reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : 0;
    
    const ratingDistribution = {
      5: reviews.filter(r => r.rating === 5).length,
      4: reviews.filter(r => r.rating === 4).length,
      3: reviews.filter(r => r.rating === 3).length,
      2: reviews.filter(r => r.rating === 2).length,
      1: reviews.filter(r => r.rating === 1).length
    };
    
    res.json({
      success: true,
      data: {
        totalReviews: reviews.length,
        averageRating: parseFloat(averageRating),
        ratingDistribution
      }
    });
  } catch (error) {
    console.error('Error fetching review stats:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch review statistics'
    });
  }
});

module.exports = router;
