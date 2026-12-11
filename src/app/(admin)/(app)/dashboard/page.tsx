import type { Metadata } from 'next';
import Link from 'next/link';
import { LuArrowUpRight, LuCalendarDays, LuFileText, LuWallet } from 'react-icons/lu';
import AttendanceSummaryCards from '../periode-absensi/[id]/AttendanceSummaryCards';
import { summarizeAttendancePeriod } from '../periode-absensi/[id]/summarizeAttendancePeriod';
import { getPeriod, getPeriods } from '../periode-absensi/db';

export const metadata: Metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

const shortcuts = [
  {
    href: '/periode-absensi',
    label: 'Periode Absensi',
    description: 'Kelola periode dan impor data absensi.',
    icon: LuCalendarDays,
  },
  {
    href: '/payroll',
    label: 'Penggajian',
    description: 'Lihat dan hitung gaji per periode.',
    icon: LuWallet,
  },
  {
    href: '/pengajuan-gaji',
    label: 'Pengajuan Gaji',
    description: 'Lihat draf pengajuan gaji yang tersimpan.',
    icon: LuFileText,
  },
];

export default async function DashboardPage() {
  const [latest] = await getPeriods();
  const data = latest ? await getPeriod(latest.id) : null;
  const period = data?.period;

  return (
    <main className="min-w-0 space-y-6">
      <h1 className="text-xl font-semibold text-heading">Dashboard</h1>

      <section className="space-y-3" aria-labelledby="dashboard-period-heading">
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-default-200 bg-linear-to-r from-primary/10 to-card p-4 sm:p-5">
          <div className="min-w-0">
            <h2 id="dashboard-period-heading" className="text-sm font-medium text-default-600">
              Periode terbaru
            </h2>
            <p className="mt-1 wrap-break-word text-lg font-semibold text-heading">
              {period?.name ?? 'Belum ada periode absensi'}
            </p>
            {period && (
              <p className="mt-1 text-sm text-default-600">
                {period.startDate
                  ? `${period.start} – ${period.end} · ${period.status}`
                  : 'Belum ada tanggal absensi'}
              </p>
            )}
          </div>
          <Link
            href={
              period
                ? {
                    pathname: '/periode-absensi',
                    query: { periode: period.id, tab: period.startDate ? 'rekap' : undefined },
                  }
                : '/periode-absensi'
            }
            className="btn min-h-10 rounded-lg bg-primary px-4 text-white"
          >
            {period?.startDate ? 'Buka Rekap Absensi' : 'Buka Periode Absensi'}
          </Link>
        </div>

        {data && <AttendanceSummaryCards {...summarizeAttendancePeriod(data)} />}
      </section>

      <section aria-labelledby="dashboard-shortcuts-heading">
        <h2 id="dashboard-shortcuts-heading" className="mb-3 text-base font-semibold text-heading">
          Akses cepat
        </h2>
        <ul className="grid gap-3 lg:grid-cols-3">
          {shortcuts.map(({ href, label, description, icon: Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="flex h-full items-start gap-3 rounded-lg border border-default-200 bg-card p-4 hover:border-primary/50 hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-heading">{label}</span>
                  <span className="mt-1 block text-sm text-default-600">{description}</span>
                </span>
                <LuArrowUpRight className="size-4 shrink-0 text-default-500" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
