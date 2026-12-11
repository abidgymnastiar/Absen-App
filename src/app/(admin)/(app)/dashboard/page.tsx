import type { Metadata } from 'next';
import Link from 'next/link';
import { LuChartColumn, LuChevronRight } from 'react-icons/lu';
import {
  getAttendanceOvertimes,
  getEmployeePayTypes,
  getPeriod,
  getPeriods,
} from '../periode-absensi/db';
import { reportDates, reportEmployees } from './attendanceReport';
import DashboardAttendance from './DashboardAttendance';

export const metadata: Metadata = { title: 'Dashboard Kehadiran' };
export const dynamic = 'force-dynamic';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const [{ periode }, periods] = await Promise.all([searchParams, getPeriods()]);
  const selected = periods.find(period => period.id === periode) ?? periods[0];
  let dashboard;

  if (selected) {
    const groupId = BigInt(selected.id);
    const [data, assignments, overtime] = await Promise.all([
      getPeriod(selected.id),
      getEmployeePayTypes(groupId),
      getAttendanceOvertimes(groupId),
    ]);
    if (data) {
      const { dates, rangeTooLong } = reportDates(data.period.startDate, data.period.endDate);
      dashboard = {
        period: data.period,
        dates,
        rangeTooLong,
        employees: reportEmployees(data, dates, assignments, overtime),
      };
    }
  }

  return (
    <main className="@container min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex items-center gap-3.5">
          <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:size-13">
            <LuChartColumn className="size-6 sm:size-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-default-950 sm:text-3xl">
              Dashboard Kehadiran
            </h1>
            <p className="mt-1 text-sm text-default-600">
              Pantau dan analisis kehadiran karyawan berdasarkan periode.
            </p>
          </div>
        </div>
        <nav
          aria-label="Lokasi halaman"
          className="hidden items-center gap-2 text-xs text-default-600 @5xl:flex"
        >
          <Link href="/periode-absensi" className="hover:text-primary">
            Absen App
          </Link>
          <LuChevronRight className="size-3" aria-hidden="true" />
          <span>Absensi &amp; Penggajian</span>
          <LuChevronRight className="size-3" aria-hidden="true" />
          <span aria-current="page" className="font-medium text-default-950">
            Dashboard Kehadiran
          </span>
        </nav>
      </header>

      <DashboardAttendance key={selected?.id} periods={periods} dashboard={dashboard} />
    </main>
  );
}
