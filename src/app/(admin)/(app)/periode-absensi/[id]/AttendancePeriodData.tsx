import type { getPeriod } from '../db';
import AttendanceRecords from './AttendanceRecords';
import PeriodNavigation from './PeriodNavigation';
import AttendanceSummaryCards from './AttendanceSummaryCards';
import {
  attendanceDayKey,
  getAttendanceScans,
  getDuplicateAttendance,
  isScheduledHoliday,
  manualEmployeeType,
} from './attendanceData';

export default function AttendancePeriodData({
  data,
  embedded = false,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getPeriod>>>;
  embedded?: boolean;
}) {
  const { period, records, corrections, holidaySchedules } = data;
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

  return (
    <>
      <PeriodNavigation period={period} active="data" embedded={embedded} />
      <section aria-labelledby="period-summary-heading">
        <h2 id="period-summary-heading" className="mb-3 text-base font-semibold text-heading">
          Rekap Periode
        </h2>
        <AttendanceSummaryCards
          employeeCount={employees.size}
          presentEmployeeCount={presentEmployees.size}
          recordCount={
            records.filter(record => record.attendanceType !== manualEmployeeType).length
          }
          recordedDayCount={recordedDays.size}
          duplicateDayCount={duplicateDayCount}
        />
      </section>
      <AttendanceRecords key={period.id} period={period} records={records} />
    </>
  );
}
