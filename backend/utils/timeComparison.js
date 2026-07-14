const GRACE_PERIOD_MINUTES = 30;
const LATE_FEE_PER_HOUR = 50;

const calculateTimeViolation = (scheduled, actual, type) => {
  if (!scheduled || !actual || !type) {
    return null;
  }

  const scheduledTime = scheduled instanceof Date ? scheduled : new Date(scheduled);
  const actualTime = actual instanceof Date ? actual : new Date(actual);

  if (Number.isNaN(scheduledTime.getTime()) || Number.isNaN(actualTime.getTime())) {
    return null;
  }

  const diff = actualTime.getTime() - scheduledTime.getTime();
  const minutes = Math.floor(Math.abs(diff) / (1000 * 60));

  if (minutes <= GRACE_PERIOD_MINUTES) {
    return null;
  }

  const chargeableMinutes = minutes - GRACE_PERIOD_MINUTES;
  const hours = Math.ceil(chargeableMinutes / 60);

  if (type === 'checkIn' && diff > 0) {
    return {
      type: 'lateCheckIn',
      minutes: chargeableMinutes,
      fee: hours * LATE_FEE_PER_HOUR,
      refund: 0
    };
  }

  if (type === 'checkOut' && diff > 0) {
    return {
      type: 'lateCheckOut',
      minutes: chargeableMinutes,
      fee: hours * LATE_FEE_PER_HOUR,
      refund: 0
    };
  }

  if (type === 'checkOut' && diff < 0) {
    return {
      type: 'earlyCheckOut',
      minutes: chargeableMinutes,
      fee: 0,
      refund: 0
    };
  }

  return null;
};

module.exports = { calculateTimeViolation };
