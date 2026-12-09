import PageBreadcrumb from '@/components/PageBreadcrumb';
import type { Metadata } from 'next';
import Link from 'next/link';
import { LuCalendarDays } from 'react-icons/lu';
import { getPeriod, getPeriods } from '../periode-absensi/db';
import PayrollPeriodResults from './[id]/PayrollPeriodResults';
import PeriodPicker from '../periode-absensi/PeriodPicker';
import { requirePayrollSession } from './requirePayrollSession';

export const metadata: Metadata = { title: 'Penggajian' };

export const dynamic = 'force-dynamic';

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  await requirePayrollSession();
  const [{ periode }, periods] = await Promise.all([searchParams, getPeriods()]);
  const current = periods.find(period => period.id === periode) ?? periods[0];

  const data = current ? await getPeriod(current.id) : null;

  return (
    <main className="min-w-0">
      <PageBreadcrumb title="Penggajian" subtitle="Absensi & Penggajian" />
      <section className="card mb-5" aria-labelledby="payroll-period-heading">
        <div className="flex flex-col gap-4 rounded-xl bg-linear-to-r from-primary/10 to-card px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <LuCalendarDays className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="payroll-period-heading"
                className="break-words text-lg font-semibold text-heading"
              >
                {current?.name ?? 'Belum ada periode absensi'}
              </h2>
              {current && (
                <p className="text-sm text-default-600">
                  {current.startDate
                    ? `${current.start} – ${current.end}`
                    : 'Belum ada tanggal absensi'}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {current ? (
              <PeriodPicker periods={periods} current={current} pathname="/payroll" />
            ) : (
              <Link
                href="/periode-absensi"
                className="btn min-h-10 rounded-lg bg-primary px-4 text-white"
              >
                Buka Periode Absensi
              </Link>
            )}
          </div>
        </div>
        {current && (
          <div className="flex flex-wrap gap-2 border-t border-default-200 px-4 py-3 sm:px-6">
            <Link
              href={{ pathname: '/periode-absensi', query: { periode: current.id } }}
              className="btn btn-sm border border-default-200"
            >
              Lihat Data Absensi
            </Link>
            <Link
              href={{ pathname: '/periode-absensi', query: { periode: current.id, tab: 'rekap' } }}
              className="btn btn-sm border border-default-200"
            >
              Lihat Rekap Absensi
            </Link>
            <Link
              href={{
                pathname: '/periode-absensi',
                query: { periode: current.id, tab: 'pengaturan' },
              }}
              className="btn btn-sm border border-default-200"
            >
              Pilah Harian / Bulanan
            </Link>
          </div>
        )}
      </section>
      {data && <PayrollPeriodResults data={data} />}
    </main>
  );
}
