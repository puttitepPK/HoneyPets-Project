const User = require('../models/User');
const Booking = require('../models/Booking');

async function recalculateUserStats(userId) {
  try {
    const user = await User.findById(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const completedBookings = await Booking.find({
      customer: userId,
      status: 'checked-out'
    });

    const totalBookings = completedBookings.length;
    const totalSpent = completedBookings.reduce((sum, booking) => {
      return sum + (booking.totalPrice || 0);
    }, 0);

    const lastBookingDate = completedBookings.length > 0
      ? completedBookings[completedBookings.length - 1].actualCheckOutTime || new Date()
      : null;

    user.stats = {
      totalBookings,
      totalSpent,
      lastBookingDate
    };

    await user.save();
    
    return {
      success: true,
      message: `Stats recalculated for user ${user.displayName}`,
      data: {
        userId: user._id,
        totalBookings,
        totalSpent,
        lastBookingDate
      }
    };
  } catch (error) {
    return {
      success: false,
      message: error.message,
      error
    };
  }
}

async function recalculateAllUserStats() {
  try {
    const users = await User.find({ role: 'user' });
    const results = [];

    for (const user of users) {
      const result = await recalculateUserStats(user._id);
      results.push(result);
    }

    const successCount = results.filter(r => r.success).length;
    return {
      success: true,
      message: `Recalculated stats for ${successCount}/${users.length} users`,
      data: results
    };
  } catch (error) {
    return {
      success: false,
      message: 'Failed to recalculate all user stats',
      error: error.message
    };
  }
}

module.exports = {
  recalculateUserStats,
  recalculateAllUserStats
};
