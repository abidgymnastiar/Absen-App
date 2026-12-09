import PageBreadcrumb from '@/components/PageBreadcrumb';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPeriod } from '../../periode-absensi/db';
import { requirePayrollSession } from '../requirePayrollSession';
import PayrollPeriodResults from './PayrollPeriodResults';

export const dynamic = 'force-dynamic';

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePayrollSession();
  const { id } = await params;
  const data = await getPeriod(id);
  if (!data) notFound();
  const { period } = data;

  return (
    <main className="min-w-0">
      <PageBreadcrumb title={`Penggajian · ${period.name}`} subtitle="Absensi & Penggajian" />
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-linear-to-r from-primary/10 to-card px-4 py-5 sm:px-6">
        <p className="text-sm text-default-600">
          {period.startDate ? `${period.start} – ${period.end}` : 'Periode belum memiliki tanggal.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href={{ pathname: '/payroll', query: { periode: period.id } }}
            className="btn btn-sm border border-default-200"
          >
            Kembali ke Penggajian
          </Link>
          <Link
            href={{ pathname: '/periode-absensi', query: { periode: period.id, tab: 'rekap' } }}
            className="btn btn-sm border border-default-200"
          >
            Lihat Rekap Absensi
          </Link>
          <Link
            href={{
              pathname: '/periode-absensi',
              query: { periode: period.id, tab: 'pengaturan' },
            }}
            className="btn btn-sm border border-default-200"
          >
            Pilah Harian / Bulanan
          </Link>
        </div>
      </div>
      <PayrollPeriodResults data={data} />
    </main>
  );
}
