import { notFound } from 'next/navigation';
import { getPeriod } from '../db';
import AttendanceRecords from './AttendanceRecords';
import PeriodNavigation from './PeriodNavigation';
import AttendanceSummaryCards from './AttendanceSummaryCards';
import {
  attendanceDayKey,
  getAttendanceScans,
  getDuplicateAttendance,
  isScheduledHoliday,
} from './attendanceData';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPeriod(id);
  if (!data) notFound();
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
    <main className="min-w-0">
      <PeriodNavigation period={period} active="data" />
      <section aria-labelledby="period-summary-heading">
        <h2 id="period-summary-heading" className="mb-3 text-base font-semibold text-heading">
          Rekap Periode
        </h2>
        <AttendanceSummaryCards
          employeeCount={employees.size}
          presentEmployeeCount={presentEmployees.size}
          recordCount={records.length}
          recordedDayCount={recordedDays.size}
          duplicateDayCount={duplicateDayCount}
        />
      </section>
      <AttendanceRecords key={period.id} period={period} records={records} />
    </main>
  );
}
