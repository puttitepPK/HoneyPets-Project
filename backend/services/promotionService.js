const Promotion = require('../models/Promotion');
const User = require('../models/User');

const initializeDefaultPromotions = async () => {
  try {
    const newUserPromotion = await Promotion.findOne({
      type: 'auto_new_user',
      name: 'Auto New User Discount'
    });

    if (!newUserPromotion) {
      const expirationDate = new Date();
      expirationDate.setDate(expirationDate.getDate() + 30);

      const promotion = new Promotion({
        name: 'Auto New User Discount',
        type: 'auto_new_user',
        discountPercentage: 10,
        expirationDate,
        description: 'Automatic 10% discount for new users. Can only be used once within 30 days.',
        isActive: true,
        applicableToUsers: 'new_users',
        maxUsesPerUser: 1,
        createdBy: null
      });

      await promotion.save();
      console.log('Default new user promotion created');
    }
  } catch (error) {
    console.error('Error initializing default promotions:', error);
  }
};

const assignNewUserPromotion = async (userId) => {
  try {
    const newUserPromotion = await Promotion.findOne({
      type: 'auto_new_user',
      name: 'Auto New User Discount'
    });

    if (newUserPromotion && newUserPromotion.isActive && !newUserPromotion.isExpired()) {
      const userAssignment = newUserPromotion.assignedUsers.find(
        u => u.userId.toString() === userId.toString()
      );

      if (!userAssignment) {
        await newUserPromotion.assignToUser(userId);
        console.log(`New user promotion assigned to user ${userId}`);
        return true;
      }
    }

    return false;
  } catch (error) {
    console.error('Error assigning new user promotion:', error);
    return false;
  }
};

const calculateDiscountAmount = (originalPrice, discountPercentage) => {
  return Math.round((originalPrice * discountPercentage) / 100);
};

const calculateFinalPrice = (originalPrice, discountAmount) => {
  return Math.max(0, originalPrice - discountAmount);
};

const validatePromotionForUser = async (promotionId, userId) => {
  try {
    const promotion = await Promotion.findById(promotionId);

    if (!promotion) {
      return { valid: false, message: 'Promotion not found' };
    }

    if (!promotion.isActive) {
      return { valid: false, message: 'Promotion is not active' };
    }

    if (promotion.isExpired()) {
      return { valid: false, message: 'Promotion has expired' };
    }

    if (promotion.totalUsageLimit && promotion.currentUsageCount >= promotion.totalUsageLimit) {
      return { valid: false, message: 'Promotion has reached its usage limit' };
    }

    const userAssignment = promotion.assignedUsers.find(
      u => u.userId.toString() === userId.toString()
    );

    if (!userAssignment) {
      return { valid: false, message: 'You do not have access to this promotion' };
    }

    if (userAssignment.isUsed) {
      return { valid: false, message: 'You have already used this promotion' };
    }

    return { valid: true, promotion };
  } catch (error) {
    console.error('Error validating promotion:', error);
    return { valid: false, message: 'Error validating promotion' };
  }
};

const getPromotionDetails = (promotion, originalPrice) => {
  const discountAmount = calculateDiscountAmount(originalPrice, promotion.discountPercentage);
  const finalPrice = calculateFinalPrice(originalPrice, discountAmount);

  return {
    promotionId: promotion._id,
    promotionName: promotion.name,
    discountPercentage: promotion.discountPercentage,
    discountAmount,
    originalPrice,
    finalPrice,
    savings: discountAmount
  };
};

module.exports = {
  initializeDefaultPromotions,
  assignNewUserPromotion,
  calculateDiscountAmount,
  calculateFinalPrice,
  validatePromotionForUser,
  getPromotionDetails
};
