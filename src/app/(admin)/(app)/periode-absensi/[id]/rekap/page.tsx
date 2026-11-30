import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LuArrowLeft } from 'react-icons/lu';
import { getAttendanceOvertimes, getPeriod } from '../../db';
import AttendanceSummary from './AttendanceSummary';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const data = await getPeriod(id);
  if (!data) notFound();
  const { period, records, corrections, holidaySchedules } = data;

  const overtimeEntries = await getAttendanceOvertimes(BigInt(period.id));

  return (
    <main className="min-w-0 px-3 sm:px-6">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-xl font-semibold text-heading">
            Rekap Absensi · {period.name}
          </h1>
          <p className="mt-1 text-sm text-default-600">
            {period.start} – {period.end}
          </p>
        </div>
        <Link
          href={`/periode-absensi/${period.id}`}
          className="btn btn-sm border border-default-200 text-default-700"
        >
          <LuArrowLeft className="size-4" aria-hidden="true" /> Kembali ke Detail
        </Link>
      </header>
      <AttendanceSummary
        key={period.id}
        period={period}
        records={records}
        corrections={corrections}
        holidaySchedules={holidaySchedules}
        overtimeEntries={overtimeEntries}
      />
    </main>
  );
}
