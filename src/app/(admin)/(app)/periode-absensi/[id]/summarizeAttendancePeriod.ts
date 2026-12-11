import type { getPeriod } from '../db';
import {
  attendanceDayKey,
  getAttendanceScans,
  getDuplicateAttendance,
  isScheduledHoliday,
  manualEmployeeType,
} from './attendanceData';

export function summarizeAttendancePeriod({
  period,
  records,
  corrections,
  holidaySchedules,
}: NonNullable<Awaited<ReturnType<typeof getPeriod>>>) {
  const { byEmployee: scans, workDates } = getAttendanceScans(records);
  const { duplicateDayCount } = getDuplicateAttendance(records, undefined, workDates);
  const holidayByEmployee = new Map(
    holidaySchedules.map(({ employeeId, weekday }) => [employeeId, weekday])
  );
  const employees = new Set<string>();
  const presentEmployees = new Set<string>();
  const recordedDays = new Set<string>();
  for (const record of records) {
    if (record.employeeId) employees.add(record.employeeId);
    if (!record.date) continue;
    recordedDays.add(record.date);
    if (!record.employeeId) continue;
    const day = scans.get(record.employeeId)?.get(record.date);
    const correction = corrections[attendanceDayKey(record.employeeId, record.date)];
    if (
      correction === undefined &&
      day?.masuk &&
      day.keluar &&
      !isScheduledHoliday(record.date, holidayByEmployee.get(record.employeeId))
    ) {
      presentEmployees.add(record.employeeId);
    }
  }

  for (const [key, correction] of Object.entries(corrections)) {
    if (correction !== 'H') continue;
    const [employeeId, date] = JSON.parse(key) as [string, string];
    if (employees.has(employeeId) && date >= period.startDate && date <= period.endDate) {
      presentEmployees.add(employeeId);
    }
  }

  return {
    employeeCount: employees.size,
    presentEmployeeCount: presentEmployees.size,
    recordCount: records.filter(record => record.attendanceType !== manualEmployeeType).length,
    recordedDayCount: recordedDays.size,
    duplicateDayCount,
  };
}
