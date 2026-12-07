const { RULE_EFFECTIVE_DATE } = require('./istTime');

const LATE_CHECKIN_CUTOFF_MINUTES = 10 * 60 + 15; // 10:15 AM IST (615 minutes from midnight)

/**
 * Converts a Date (or ISO string) into minutes from midnight in Asia/Kolkata (IST).
 */
function getISTMinutesFromMidnight(dateInput) {
  if (!dateInput) return null;
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(d);

  const hourStr = parts.find((p) => p.type === 'hour')?.value;
  const minuteStr = parts.find((p) => p.type === 'minute')?.value;
  if (hourStr === undefined || minuteStr === undefined) return null;

  const istHour = Number(hourStr) % 24;
  const istMinute = Number(minuteStr);
  return istHour * 60 + istMinute;
}

/**
 * Returns true if checkInTime is strictly after 10:15 AM IST (> 615 minutes from midnight).
 */
function isCheckInLateIST(checkInTime) {
  const mins = getISTMinutesFromMidnight(checkInTime);
  if (mins === null) return false;
  return mins > LATE_CHECKIN_CUTOFF_MINUTES;
}

/**
 * Evaluates attendance classification according to strict TechE rules:
 * - Historical records with date < '2026-12-08' keep the previous full-day present rule
 *   (never marked late, quarter-day, or half-day absent).
 * - For date >= '2026-12-08':
 *   - No record / ABSENT / MISSING_CHECKOUT -> FULL_DAY_ABSENT
 *   - CURRENTLY_WORKING -> PENDING (isLateCheckIn still computed)
 *   - Priority 1: isLateCheckIn (> 10:15 AM IST) -> HALF_DAY_ABSENT (overrides worked hours)
 *   - Priority 2 (on-time check-in <= 10:15 AM IST):
 *     - workedMinutes < 420 (< 7h 00m) -> HALF_DAY_ABSENT
 *     - workedMinutes >= 420 && <= 465 (7h 00m to 7h 45m) -> QUARTER_DAY_ABSENT
 *     - workedMinutes > 465 (> 7h 45m) -> PRESENT
 */
function evaluateAttendanceClassification({
  checkInTime,
  checkOutTime,
  workedMinutes,
  status,
  date
}) {
  const isLegacyDate = Boolean(date && date < RULE_EFFECTIVE_DATE);
  const isLateCheckIn = !isLegacyDate && checkInTime ? isCheckInLateIST(checkInTime) : false;

  if (!status || status === 'ABSENT' || status === 'MISSING_CHECKOUT' || !checkInTime) {
    return {
      isLateCheckIn,
      attendanceCategory: 'FULL_DAY_ABSENT'
    };
  }

  if (status === 'CURRENTLY_WORKING' || !checkOutTime) {
    return {
      isLateCheckIn,
      attendanceCategory: 'PENDING'
    };
  }

  // Legacy records before 2026-12-08 keep the previous full-day present rule
  if (isLegacyDate) {
    return {
      isLateCheckIn: false,
      attendanceCategory: 'PRESENT'
    };
  }

  // Priority 1: Check-In after 10:15 AM IST overrides total worked hours
  if (isLateCheckIn) {
    return {
      isLateCheckIn: true,
      attendanceCategory: 'HALF_DAY_ABSENT'
    };
  }

  // Priority 2: On-time check-in evaluated by worked minutes
  let effectiveWorkedMinutes = Number(workedMinutes);
  if (!Number.isFinite(effectiveWorkedMinutes)) {
    const diffMs = new Date(checkOutTime).getTime() - new Date(checkInTime).getTime();
    effectiveWorkedMinutes = Math.max(0, Math.floor(diffMs / 60000));
  }

  if (effectiveWorkedMinutes < 420) {
    return {
      isLateCheckIn: false,
      attendanceCategory: 'HALF_DAY_ABSENT'
    };
  }

  if (effectiveWorkedMinutes <= 465) {
    return {
      isLateCheckIn: false,
      attendanceCategory: 'QUARTER_DAY_ABSENT'
    };
  }

  return {
    isLateCheckIn: false,
    attendanceCategory: 'PRESENT'
  };
}

/**
 * Normalizes a plain or Mongoose attendance record so historical records without
 * persisted isLateCheckIn / attendanceCategory fields always expose accurate values.
 */
function enrichAttendanceRecord(record) {
  if (!record) return null;
  const plain = typeof record.toObject === 'function' ? record.toObject() : { ...record };
  const evaluated = evaluateAttendanceClassification({
    checkInTime: plain.checkInTime,
    checkOutTime: plain.checkOutTime,
    workedMinutes: plain.totalWorkedMinutes,
    status: plain.status,
    date: plain.date
  });

  return {
    ...plain,
    isLateCheckIn: evaluated.isLateCheckIn,
    attendanceCategory: evaluated.attendanceCategory
  };
}

module.exports = {
  LATE_CHECKIN_CUTOFF_MINUTES,
  getISTMinutesFromMidnight,
  isCheckInLateIST,
  evaluateAttendanceClassification,
  enrichAttendanceRecord
};
