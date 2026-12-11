import PageBreadcrumb from '@/components/PageBreadcrumb';
import type { Metadata } from 'next';
import { getPeriod, getPeriods } from './db';
import AttendancePeriodData from './[id]/AttendancePeriodData';
import AttendanceRecap from './[id]/rekap/AttendanceRecap';
import AttendancePeriods from './AttendancePeriods';

export const metadata: Metadata = { title: 'Periode Absensi' };

export const dynamic = 'force-dynamic';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string; tab?: string }>;
}) {
  const [{ periode, tab }, periods] = await Promise.all([searchParams, getPeriods()]);
  const current = periods.find(period => period.id === periode) ?? periods[0];
  const data = current ? await getPeriod(current.id) : null;
  return (
    <main>
      <PageBreadcrumb title="Periode Absensi" subtitle="Absensi & Penggajian" />
      <AttendancePeriods key={current?.id} periods={periods} current={current} />
      {data &&
        (tab === 'rekap' || tab === 'pengaturan' ? (
          <AttendanceRecap data={data} settings={tab === 'pengaturan'} embedded />
        ) : (
          <AttendancePeriodData data={data} embedded />
        ))}
    </main>
  );
}
