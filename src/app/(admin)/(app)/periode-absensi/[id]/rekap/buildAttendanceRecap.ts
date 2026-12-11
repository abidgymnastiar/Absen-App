import {
  attendanceDayKey,
  dailyIndicators,
  formatAttendanceType,
  getAttendanceScans,
  getDuplicateAttendance,
  isScheduledHoliday,
  permissionLetterType,
  type Attendance,
  type AttendanceHolidaySchedule,
  type AttendanceStatus,
  type PermissionLetterType,
} from '../attendanceData';
import { getOvertimeDayStatuses, type AttendanceOvertime } from '../../overtime';

export function buildAttendanceRecap({
  records,
  dates,
  corrections,
  holidaySchedules,
  overtimeEntries,
}: {
  records: Attendance[];
  dates: readonly string[];
  corrections: Record<string, AttendanceStatus>;
  holidaySchedules: AttendanceHolidaySchedule[];
  overtimeEntries: readonly AttendanceOvertime[];
}) {
  const roster = new Map<
    string,
    {
      name: string;
      position: string;
      department: string;
      days: Map<string, string>;
      automaticDays: Map<string, string>;
      permissionDetails: Map<string, PermissionLetterType>;
    }
  >();
  const dateSet = new Set(dates);
  const { byEmployee: scansByEmployee, workDates } = getAttendanceScans(records);
  const { byEmployee: duplicatesByEmployee, duplicateDayCount } = getDuplicateAttendance(
    records,
    dateSet,
    workDates
  );
  let scanCount = 0;
  const loggedDates = new Set<string>();
  for (const record of records) {
    const employee = roster.get(record.employeeId) ?? {
      name: record.employeeName,
      position: record.position,
      department: record.department.trim(),
      days: new Map<string, string>(),
      automaticDays: new Map<string, string>(),
      permissionDetails: new Map<string, PermissionLetterType>(),
    };
    if (!employee.position) employee.position = record.position;
    if (!employee.department) employee.department = record.department.trim();
    roster.set(record.employeeId, employee);
    if (dateSet.has(record.date)) {
      loggedDates.add(record.date);
      scanCount++;
    }
    const workDate = workDates.get(record.id) ?? record.date;
    if (dateSet.has(workDate)) {
      const type = record.attendanceType.trim().toLowerCase();
      const scans = scansByEmployee.get(record.employeeId)?.get(workDate);
      const isAbsent = [
        'a',
        'alpa',
        'absen',
        'alpha',
        'off',
        'tidak hadir',
        'tidak masuk',
      ].includes(type);
      let status = formatAttendanceType(record.attendanceType);
      if (scans?.masuk && scans.keluar) status = 'Hadir';
      else if (scans?.masuk) status = 'Belum absen keluar';
      else if (scans?.keluar) status = 'Belum absen masuk';
      else if (type === 'hadir') status = 'Absen belum lengkap';
      else if (isAbsent) status = 'Tidak hadir';
      else if (type === 'l' || type === 'libur') status = 'Libur';
      if (type || !employee.automaticDays.has(workDate)) {
        employee.automaticDays.set(workDate, status);
        const detail =
          status === dailyIndicators.I.status
            ? (permissionLetterType(record.attendanceType) ??
              permissionLetterType(record.description))
            : undefined;
        if (detail) employee.permissionDetails.set(workDate, detail);
        else employee.permissionDetails.delete(workDate);
      }
      if (type || !employee.days.has(workDate)) employee.days.set(workDate, status);
    }
  }

  const holidayByEmployee = new Map(
    holidaySchedules.map(({ employeeId, weekday }) => [employeeId, weekday])
  );
  const effectiveCorrections = { ...corrections };
  for (const [employeeId, weekday] of holidayByEmployee) {
    if (!roster.has(employeeId)) continue;
    for (const date of dates) {
      if (isScheduledHoliday(date, weekday)) {
        const key = attendanceDayKey(employeeId, date);
        effectiveCorrections[key] ??= 'L';
      }
    }
  }

  for (const [key, correction] of Object.entries(effectiveCorrections)) {
    const [employeeId, date] = JSON.parse(key) as [string, string];
    if (dateSet.has(date))
      roster.get(employeeId)?.days.set(date, dailyIndicators[correction].status);
  }

  const overtimeStatuses = getOvertimeDayStatuses(overtimeEntries);
  for (const [key, status] of overtimeStatuses) {
    if (status !== 'H' || corrections[key] === 'POT') continue;
    const [employeeId, date] = JSON.parse(key) as [string, string];
    if (dateSet.has(date)) roster.get(employeeId)?.days.set(date, dailyIndicators.H.status);
  }

  return {
    roster,
    dateSet,
    scansByEmployee,
    workDates,
    duplicatesByEmployee,
    duplicateDayCount,
    scanCount,
    loggedDates,
    holidayByEmployee,
    effectiveCorrections,
    overtimeStatuses,
  };
}
