import type { getPeriod } from '../db';
import AttendanceRecords from './AttendanceRecords';
import PeriodNavigation from './PeriodNavigation';
import AttendanceSummaryCards from './AttendanceSummaryCards';
import { summarizeAttendancePeriod } from './summarizeAttendancePeriod';

export default function AttendancePeriodData({
  data,
  embedded = false,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getPeriod>>>;
  embedded?: boolean;
}) {
  const { period, records } = data;

  return (
    <>
      <PeriodNavigation period={period} active="data" embedded={embedded} />
      <section aria-labelledby="period-summary-heading">
        <h2 id="period-summary-heading" className="mb-3 text-base font-semibold text-heading">
          Rekap Periode
        </h2>
        <AttendanceSummaryCards {...summarizeAttendancePeriod(data)} />
      </section>
      <AttendanceRecords key={period.id} period={period} records={records} />
    </>
  );
}
