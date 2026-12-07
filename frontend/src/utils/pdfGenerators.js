import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable/es';
import {
  formatDuration,
  formatTime12hIST,
  formatDatePretty,
  getDaysInMonth,
  getShiftTargetMinutesClient
} from './timeUtils.js';
import { getCategoryMeta } from './attendanceDisplay.js';

export function generateDailyAttendancePdf({
  dateStr,
  todayIST,
  employees,
  recordsByKey,
  holiday
}) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4'
  });

  const [y, m, d] = dateStr.split('-').map(Number);
  const isSunday = new Date(Date.UTC(y, m - 1, d)).getUTCDay() === 0;
  const isFuture = dateStr > todayIST;
  const isFullHoliday = holiday?.type === 'HOLIDAY';
  const isHalfDay = holiday?.type === 'HALF_DAY';
  const targetShiftMinutes = getShiftTargetMinutesClient(dateStr, isHalfDay);
  const targetShiftLabel = `${formatDuration(targetShiftMinutes)} (${targetShiftMinutes} mins)${isHalfDay ? ' [Half-Day]' : ''}`;

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text('TechE Education — Daily Attendance Report', 40, 38);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  const holidayNote = holiday ? `   |   ${holiday.type}: ${holiday.title}` : '';
  doc.text(
    `Date: ${formatDatePretty(dateStr)} (${dateStr})   |   Required Shift: ${targetShiftLabel}${holidayNote}   |   Timezone: IST`,
    40,
    56
  );

  const activeEmployees = employees.filter((emp) => emp.isActive !== false);

  const body = activeEmployees.map((emp) => {
    const record = recordsByKey.get(`${emp.employeeId}__${dateStr}`);
    if (record) {
      const workedStr =
        record.status === 'COMPLETED'
          ? formatDuration(record.totalWorkedMinutes)
          : '--';
      const shortfallStr =
        record.status === 'COMPLETED'
          ? formatDuration(
              record.shortfallMinutes !== undefined
                ? record.shortfallMinutes
                : Math.max(0, targetShiftMinutes - (record.totalWorkedMinutes || 0))
            )
          : record.status === 'MISSING_CHECKOUT'
            ? formatDuration(targetShiftMinutes)
            : '--';

      const lateStr = record.isLateCheckIn ? 'YES' : 'No';
      const catMeta = getCategoryMeta(record.attendanceCategory);
      const statusLabel = catMeta.label;

      return [
        emp.employeeId,
        emp.name,
        formatTime12hIST(record.checkInTime),
        record.checkOutTime ? formatTime12hIST(record.checkOutTime) : '--',
        workedStr,
        shortfallStr,
        lateStr,
        statusLabel,
        record.dailyTask || '--'
      ];
    }

    if (isSunday) {
      return [emp.employeeId, emp.name, '--', '--', '--', '--', '--', 'HOLIDAY', 'Sunday Holiday'];
    }
    if (isFullHoliday) {
      return [emp.employeeId, emp.name, '--', '--', '--', '--', '--', 'HOLIDAY', holiday.title];
    }
    if (isFuture) {
      return [emp.employeeId, emp.name, '--', '--', '--', '--', '--', 'UPCOMING', '--'];
    }

    return [
      emp.employeeId,
      emp.name,
      '--',
      '--',
      '0h 0m',
      formatDuration(targetShiftMinutes),
      '--',
      'Full Day Absent',
      '--'
    ];
  });

  autoTable(doc, {
    startY: 70,
    head: [
      [
        'Emp ID',
        'Employee Name',
        'Check-In',
        'Check-Out',
        'Total Time',
        `Shortfall (vs ${formatDuration(targetShiftMinutes)})`,
        'Late (>10:15)',
        'Status',
        'Notes'
      ]
    ],
    body,
    theme: 'grid',
    styles: {
      fontSize: 8.5,
      cellPadding: 5,
      textColor: [30, 41, 59],
      valign: 'middle'
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold'
    },
    columnStyles: {
      0: { cellWidth: 64 },
      1: { cellWidth: 110 },
      2: { cellWidth: 58 },
      3: { cellWidth: 58 },
      4: { cellWidth: 54 },
      5: { cellWidth: 82 },
      6: { cellWidth: 62, halign: 'center' },
      7: { cellWidth: 96 },
      8: { cellWidth: 'auto' }
    },
    didParseCell(data) {
      if (data.section === 'body' && data.column.index === 7) {
        const val = String(data.cell.raw || '');
        if (val === 'Full Day Absent') {
          data.cell.styles.textColor = [185, 28, 28];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'Half Day Absent') {
          data.cell.styles.textColor = [194, 65, 12];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'Quarter Day Absent') {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'Present') {
          data.cell.styles.textColor = [4, 120, 87];
          data.cell.styles.fontStyle = 'bold';
        } else if (val === 'HOLIDAY') {
          data.cell.styles.textColor = [180, 83, 9];
          data.cell.styles.fontStyle = 'bold';
        }
      }
      if (data.section === 'body' && data.column.index === 6 && data.cell.raw === 'YES') {
        data.cell.styles.textColor = [126, 34, 206];
        data.cell.styles.fontStyle = 'bold';
      }
    }
  });

  doc.save(`TECHE_Daily_Attendance_${dateStr}.pdf`);
}

export function generateMonthlySummaryPdf({
  yearMonth,
  todayIST,
  employees,
  recordsByKey,
  holidayMap = new Map()
}) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4'
  });

  const allDays = getDaysInMonth(yearMonth);
  // Exclude Sundays AND full public holidays from elapsed working days
  const elapsedWorkingDays = allDays.filter((d) => {
    if (d.isSunday) return false;
    const h = holidayMap.get(d.dateStr);
    if (h?.type === 'HOLIDAY') return false;
    return d.dateStr <= todayIST;
  });

  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text('TechE Education — Monthly Attendance Summary Report', 40, 38);

  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Ledger Period: ${yearMonth}   |   Elapsed Working Days (Excl. Sundays & Holidays): ${elapsedWorkingDays.length}   |   Standard Shift: 8h 00m / Half-Day: 4h 00m`,
    40,
    56
  );

  const activeEmployees = employees.filter((emp) => emp.isActive !== false);

  const body = activeEmployees.map((emp) => {
    let presentDays = 0;
    let fullAbsentDays = 0;
    let halfAbsentDays = 0;
    let quarterAbsentDays = 0;
    let lateDays = 0;
    let totalWorkedMinutes = 0;

    for (const dayInfo of elapsedWorkingDays) {
      const record = recordsByKey.get(`${emp.employeeId}__${dayInfo.dateStr}`);
      if (record) {
        if (record.isLateCheckIn) {
          lateDays += 1;
        }
        if (record.attendanceCategory === 'PRESENT') {
          presentDays += 1;
        } else if (record.attendanceCategory === 'QUARTER_DAY_ABSENT') {
          quarterAbsentDays += 1;
        } else if (record.attendanceCategory === 'HALF_DAY_ABSENT') {
          halfAbsentDays += 1;
        } else if (record.attendanceCategory === 'FULL_DAY_ABSENT') {
          fullAbsentDays += 1;
        }

        if (record.status === 'COMPLETED') {
          totalWorkedMinutes += Number(record.totalWorkedMinutes) || 0;
        }
      } else if (dayInfo.dateStr < todayIST) {
        fullAbsentDays += 1;
      }
    }

    const totalWorkingDays = elapsedWorkingDays.length;

    return [
      emp.employeeId,
      emp.name,
      String(totalWorkingDays),
      String(presentDays),
      String(fullAbsentDays),
      String(halfAbsentDays),
      String(quarterAbsentDays),
      String(lateDays),
      formatDuration(totalWorkedMinutes)
    ];
  });

  autoTable(doc, {
    startY: 70,
    head: [
      [
        'Emp ID',
        'Employee Name',
        'Working Days',
        'Present',
        'Full Absent',
        'Half Absent',
        'Quarter Absent',
        'Late (>10:15)',
        'Total Worked Hours'
      ]
    ],
    body,
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 6,
      textColor: [30, 41, 59],
      valign: 'middle'
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold'
    },
    columnStyles: {
      0: { cellWidth: 75 },
      1: { cellWidth: 145 },
      2: { halign: 'center' },
      3: { halign: 'center' },
      4: { halign: 'center' },
      5: { halign: 'center' },
      6: { halign: 'center' },
      7: { halign: 'center' },
      8: { halign: 'center', fontStyle: 'bold' }
    }
  });

  doc.save(`TECHE_Monthly_Attendance_Report_${yearMonth}.pdf`);
}
