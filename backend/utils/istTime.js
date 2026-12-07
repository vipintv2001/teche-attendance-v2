const RULE_EFFECTIVE_DATE = '2026-12-08';
const REQUIRED_SHIFT_MINUTES = 480; // 8 hours 00 minutes
const HALF_DAY_SHIFT_MINUTES = 240; // 4 hours 00 minutes
const LEGACY_REQUIRED_SHIFT_MINUTES = 450; // 7 hours 30 minutes (before 2026-12-08)
const LEGACY_HALF_DAY_SHIFT_MINUTES = 225; // 3 hours 45 minutes (before 2026-12-08)

function getShiftTargetMinutes(dateStr, isHalfDay = false) {
  if (dateStr && dateStr < RULE_EFFECTIVE_DATE) {
    return isHalfDay ? LEGACY_HALF_DAY_SHIFT_MINUTES : LEGACY_REQUIRED_SHIFT_MINUTES;
  }
  return isHalfDay ? HALF_DAY_SHIFT_MINUTES : REQUIRED_SHIFT_MINUTES;
}

/**
 * Returns current date in Asia/Kolkata (IST) formatted as "YYYY-MM-DD".
 */
function getTodayIST(referenceDate = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(referenceDate);
}

/**
 * Parses an IST date ("YYYY-MM-DD") and time ("HH:MM") into a UTC Date object.
 */
function parseISTDateTime(dateStr, hhmmStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    throw new Error('Invalid date format. Expected YYYY-MM-DD.');
  }
  if (!/^\d{2}:\d{2}$/.test(hhmmStr)) {
    throw new Error('Invalid time format. Expected HH:MM.');
  }
  const isoString = `${dateStr}T${hhmmStr}:00+05:30`;
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid IST date/time value.');
  }
  return parsed;
}

/**
 * Computes worked and shortfall minutes against the target requirement (default 480 min, or 240 for half-day).
 */
function calculateShiftDurations(checkInTime, checkOutTime, targetMinutes = REQUIRED_SHIFT_MINUTES) {
  const diffMs = checkOutTime.getTime() - checkInTime.getTime();
  const totalWorkedMinutes = Math.max(0, Math.floor(diffMs / 60000));
  const shortfallMinutes = Math.max(0, targetMinutes - totalWorkedMinutes);
  return { totalWorkedMinutes, shortfallMinutes };
}

module.exports = {
  RULE_EFFECTIVE_DATE,
  REQUIRED_SHIFT_MINUTES,
  HALF_DAY_SHIFT_MINUTES,
  LEGACY_REQUIRED_SHIFT_MINUTES,
  LEGACY_HALF_DAY_SHIFT_MINUTES,
  getShiftTargetMinutes,
  getTodayIST,
  parseISTDateTime,
  calculateShiftDurations
};
