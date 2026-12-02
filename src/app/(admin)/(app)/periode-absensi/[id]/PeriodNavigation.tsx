import Link from 'next/link';
import { LuArrowLeft, LuCalendarDays, LuChartColumn, LuList, LuSettings } from 'react-icons/lu';
import type { Period } from '../periods';

export default function PeriodNavigation({
  period,
  active,
  embedded = false,
}: {
  period: Period;
  embedded?: boolean;
  active: 'data' | 'rekap' | 'pengaturan';
}) {
  const base = `/periode-absensi/${period.id}`;
  const overview = `/periode-absensi?periode=${period.id}`;
  const sections = [
    {
      id: 'data',
      label: 'Data Absensi',
      href: embedded ? overview : base,
      Icon: LuList,
    },
    {
      id: 'rekap',
      label: 'Rekap Absensi',
      href: embedded ? `${overview}&tab=rekap` : `${base}/rekap`,
      Icon: LuChartColumn,
    },
    {
      id: 'pengaturan',
      label: 'Pengaturan',
      href: embedded ? `${overview}&tab=pengaturan` : `${base}/rekap?pengupahan=atur`,
      Icon: LuSettings,
    },
  ] as const;

  return (
    <header className="card mb-5 min-w-0">
      {!embedded && (
        <div className="px-4 py-4 sm:px-5">
          <Link
            href={`/periode-absensi?periode=${period.id}`}
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-medium text-default-600 hover:text-primary"
          >
            <LuArrowLeft className="size-4" aria-hidden="true" />
            Periode Absensi
          </Link>
          <h1 className="break-words text-xl font-semibold text-heading">{period.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-default-600">
            <span className="inline-flex items-center gap-1.5">
              <LuCalendarDays className="size-4" aria-hidden="true" />
              {period.startDate ? `${period.start} – ${period.end}` : 'Belum ada tanggal absensi'}
            </span>
            {period.status !== 'Ditutup' && (
              <span className="rounded-full bg-default-100 px-2.5 py-0.5 text-xs font-medium">
                {period.status}
              </span>
            )}
          </div>
        </div>
      )}
      <nav
        aria-label="Halaman periode absensi"
        className="border-t border-default-200 px-2 sm:px-4"
      >
        <ul className="flex flex-wrap gap-x-1 sm:gap-x-3">
          {sections.map(({ id, label, href, Icon }) => (
            <li key={id}>
              <Link
                href={href}
                scroll={!embedded}
                aria-current={active === id ? 'page' : undefined}
                className={`inline-flex items-center gap-1.5 border-b-2 px-2 py-3 text-sm font-medium sm:px-3 ${active === id ? 'border-primary text-primary' : 'border-transparent text-default-600 hover:text-heading'}`}
              >
                <Icon className="hidden size-4 sm:block" aria-hidden="true" />
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
