export const ATTENDANCE_CATEGORY_META = {
  PRESENT: {
    label: 'Present',
    shortCode: 'P',
    badgeClass: 'bg-emerald-100 text-emerald-800',
    cellClass: 'bg-emerald-50/80 text-emerald-800',
    textClass: 'text-emerald-700'
  },
  QUARTER_DAY_ABSENT: {
    label: 'Quarter Day Absent',
    shortCode: 'QDA',
    badgeClass: 'bg-amber-100 text-amber-800',
    cellClass: 'bg-amber-50/80 text-amber-800',
    textClass: 'text-amber-700'
  },
  HALF_DAY_ABSENT: {
    label: 'Half Day Absent',
    shortCode: 'HDA',
    badgeClass: 'bg-orange-100 text-orange-800',
    cellClass: 'bg-orange-50/80 text-orange-800',
    textClass: 'text-orange-700'
  },
  FULL_DAY_ABSENT: {
    label: 'Full Day Absent',
    shortCode: 'A',
    badgeClass: 'bg-rose-100 text-rose-800',
    cellClass: 'bg-rose-50/80 text-rose-800',
    textClass: 'text-rose-700'
  },
  PENDING: {
    label: 'Currently Working',
    shortCode: 'ACTIVE',
    badgeClass: 'bg-indigo-100 text-indigo-800',
    cellClass: 'bg-indigo-50/60 text-indigo-700',
    textClass: 'text-indigo-700'
  }
};

export function getCategoryMeta(category) {
  return ATTENDANCE_CATEGORY_META[category] || ATTENDANCE_CATEGORY_META.PENDING;
}

export function getCompletedShiftStatusLabel(shift) {
  if (!shift) return 'Completed';
  const cat = shift.attendanceCategory;
  if (cat === 'PRESENT') return 'Present';
  if (cat === 'QUARTER_DAY_ABSENT') return 'Quarter Day Absent';
  if (cat === 'HALF_DAY_ABSENT') {
    return shift.isLateCheckIn
      ? 'Half Day Absent — Late Check-In'
      : 'Half Day Absent — Below 7h';
  }
  if (cat === 'FULL_DAY_ABSENT') return 'Full Day Absent';
  return 'Completed';
}
