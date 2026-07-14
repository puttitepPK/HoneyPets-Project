const calculateRefundPolicy = (checkInDate, cancellationDate) => {
  const now = new Date(cancellationDate);
  const checkIn = new Date(checkInDate);
  
  const millisecondsPerDay = 1000 * 60 * 60 * 24;
  const daysRemaining = Math.ceil((checkIn - now) / millisecondsPerDay);
  
  let refundPercentage = 0;
  let refundCategory = '';
  
  if (daysRemaining >= 10) {
    refundPercentage = 100;
    refundCategory = '10-14 days before';
  } else if (daysRemaining >= 4) {
    refundPercentage = 50;
    refundCategory = '4-9 days before';
  } else {
    refundPercentage = 0;
    refundCategory = 'Less than 4 days before';
  }
  
  return {
    refundPercentage,
    refundCategory,
    daysRemaining
  };
};

const calculateRefundAmount = (totalPrice, refundPercentage) => {
  return Math.round((totalPrice * refundPercentage) / 100);
};

const getRefundReason = (daysRemaining) => {
  if (daysRemaining >= 10) {
    return 'Full refund - Cancelled 10-14 days before reservation';
  } else if (daysRemaining >= 4) {
    return '50% refund - Cancelled 4-9 days before reservation';
  } else {
    return 'No refund - Cancelled less than 4 days before reservation (Reserved)';
  }
};

module.exports = {
  calculateRefundPolicy,
  calculateRefundAmount,
  getRefundReason
};
