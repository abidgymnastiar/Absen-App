'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LuCalendarCheck,
  LuCalendarDays,
  LuClipboardList,
  LuDownload,
  LuFileCheck,
  LuLayers,
  LuThermometer,
  LuUserCheck,
  LuUsers,
  LuUserX,
} from 'react-icons/lu';
import type { Period } from '../periode-absensi/periods';
import { payTypeLabels, type PayTypeFilter } from '../periode-absensi/payTypes';
import {
  attendanceCategories,
  formatRate,
  summarizeReport,
  type ReportEmployee,
} from './attendanceReport';
import { AttendanceTrend, DistributionChart } from './AttendanceCharts';
import EmployeeAttendanceTable from './EmployeeAttendanceTable';

const statusIcons = {
  present: LuUserCheck,
  permission: LuClipboardList,
  sickWithoutLetter: LuThermometer,
  sickWithLetter: LuFileCheck,
  absent: LuUserX,
  other: LuLayers,
};
const formatCount = new Intl.NumberFormat('id-ID');

type DashboardData = {
  period: Period;
  dates: string[];
  rangeTooLong: boolean;
  employees: ReportEmployee[];
};

export default function DashboardAttendance({
  periods,
  dashboard,
}: {
  periods: Period[];
  dashboard?: DashboardData;
}) {
  const router = useRouter();
  const [changingPeriod, startTransition] = useTransition();
  const [payType, setPayType] = useState<PayTypeFilter>('ALL');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const report = useMemo(() => {
    if (!dashboard) return null;
    const employees =
      payType === 'ALL'
        ? dashboard.employees
        : dashboard.employees.filter(employee => employee.payType === payType);
    return summarizeReport(employees, dashboard.dates);
  }, [dashboard, payType]);

  const visibleCategories = attendanceCategories.filter(
    ({ id }) => id !== 'other' || !!report?.totals.other
  );

  async function downloadReport() {
    if (!dashboard || !report || !report.employeeWorkDays || exporting) return;
    setExporting(true);
    setExportError('');
    try {
      const { exportAttendanceReport } = await import('./exportAttendanceReport');
      await exportAttendanceReport(dashboard.period, report, payType);
    } catch {
      setExportError('Laporan gagal diunduh. Coba lagi.');
    } finally {
      setExporting(false);
    }
  }

  const summary = report && [
    {
      label: 'Total Karyawan',
      count: report.rows.length,
      icon: LuUsers,
      tone: 'bg-primary/10 text-primary',
    },
    {
      label: 'Total Hari Kerja',
      count: report.workingDates,
      icon: LuCalendarDays,
      tone: 'bg-primary/10 text-primary',
    },
    {
      label: 'Karyawan Hadir',
      count: report.presentEmployees,
      icon: LuCalendarCheck,
      tone: 'bg-green-500/10 text-green-700 dark:text-green-300',
      detail: report.rows.length
        ? `${formatRate(report.presentEmployees, report.rows.length)} dari total karyawan`
        : undefined,
    },
  ];

  return (
    <>
      <section
        aria-label="Filter dashboard"
        className="rounded-xl border border-default-200 bg-card p-3.5 shadow-sm sm:p-4"
      >
        <div className="grid items-start gap-3 @xl:grid-cols-2 @3xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_auto] @3xl:gap-x-4 @3xl:gap-y-1.5">
          <label className="flex min-w-0 items-center gap-3 @3xl:row-span-2 @3xl:grid @3xl:grid-cols-[auto_minmax(0,1fr)] @3xl:grid-rows-subgrid @3xl:items-start @3xl:gap-y-1.5 @3xl:border-e @3xl:border-default-200 @3xl:pe-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary @3xl:row-span-2 @3xl:self-center">
              <LuCalendarDays className="size-5" aria-hidden="true" />
            </span>
            <span className="block min-w-0 flex-1 @3xl:contents">
              <span className="mb-1.5 block text-sm font-semibold text-default-950 @3xl:mb-0">
                Periode Absensi
              </span>
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <select
                  className="form-input min-w-0 flex-1 bg-card text-sm font-medium @6xl:min-w-32"
                  value={dashboard?.period.id ?? ''}
                  aria-label="Periode Absensi"
                  disabled={!periods.length || changingPeriod}
                  onChange={event => {
                    const nextPeriod = event.target.value;
                    startTransition(() =>
                      router.push(`/dashboard?periode=${encodeURIComponent(nextPeriod)}`, {
                        scroll: false,
                      })
                    );
                  }}
                >
                  {!dashboard && <option value="">Pilih periode</option>}
                  {periods.map(period => (
                    <option key={period.id} value={period.id}>
                      {period.name}
                    </option>
                  ))}
                </select>
                {dashboard?.period.startDate && (
                  <span className="flex basis-full items-center gap-1 whitespace-nowrap text-xs text-default-600 @6xl:basis-auto">
                    {dashboard.period.start} – {dashboard.period.end}
                  </span>
                )}
              </span>
            </span>
          </label>
          <label className="flex min-w-0 items-center gap-3 @3xl:row-span-2 @3xl:grid @3xl:grid-cols-[auto_minmax(0,1fr)] @3xl:grid-rows-subgrid @3xl:items-start @3xl:gap-y-1.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary @3xl:row-span-2 @3xl:self-center">
              <LuUsers className="size-5" aria-hidden="true" />
            </span>
            <span className="block min-w-0 flex-1 @3xl:contents">
              <span className="mb-1.5 block text-sm font-semibold text-default-950 @3xl:mb-0">
                Jenis Pengupahan
              </span>
              <select
                className="form-input min-w-0 bg-card text-sm"
                value={payType}
                disabled={!dashboard || changingPeriod}
                onChange={event => setPayType(event.target.value as PayTypeFilter)}
              >
                <option value="ALL">Semua Jenis</option>
                {Object.entries(payTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <button
            type="button"
            className="btn h-9.25 shrink-0 whitespace-nowrap rounded-lg bg-primary px-4 text-white disabled:opacity-55 @xl:col-span-2 @xl:justify-self-end @3xl:col-span-1 @3xl:col-start-3 @3xl:row-start-2"
            disabled={!report?.employeeWorkDays || exporting || changingPeriod}
            onClick={downloadReport}
          >
            <LuDownload className="size-4" aria-hidden="true" />
            {exporting ? 'Menyiapkan PDF…' : 'Unduh Laporan'}
          </button>
        </div>
        {exportError && (
          <p role="alert" className="mt-3 text-sm text-danger">
            {exportError}
          </p>
        )}
      </section>

      {dashboard && report && summary && dashboard.dates.length > 0 ? (
        <>
          <dl
            aria-label="Ringkasan periode"
            className="grid gap-y-3 rounded-xl border border-primary/15 bg-linear-to-r from-primary/4 to-primary/8 px-3 py-4 @xl:grid-cols-3 sm:py-5"
          >
            {summary.map(({ label, count, icon: Icon, tone, detail }, index) => (
              <div
                key={label}
                className={`flex items-center gap-3 px-3 sm:gap-4 sm:px-4 ${index ? '@xl:border-s @xl:border-primary/15' : ''}`}
              >
                <div
                  className={`grid size-11 shrink-0 place-items-center rounded-xl sm:size-14 ${tone}`}
                >
                  <Icon className="size-5 sm:size-6" aria-hidden="true" />
                </div>
                <div className="flex min-w-0 flex-col">
                  <dt className="text-sm font-medium text-default-700">{label}</dt>
                  <dd className="order-first mb-1 text-2xl font-bold tabular-nums text-default-950 sm:text-3xl">
                    {formatCount.format(count)}
                  </dd>
                  {detail && <dd className="mt-1 text-xs text-default-600">{detail}</dd>}
                </div>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @5xl:grid-cols-[repeat(auto-fit,minmax(9.25rem,1fr))]">
            {visibleCategories.map(({ id, label, color, background, textColor }) => {
              const Icon = statusIcons[id];
              const count = report.totals[id];
              return (
                <div
                  key={id}
                  className="flex min-w-0 flex-col rounded-xl border border-default-200 bg-card p-3 shadow-sm sm:p-3.5"
                >
                  <div className="flex flex-1 flex-col items-start gap-2.5 @lg:flex-row">
                    <span
                      className={`grid size-9 shrink-0 place-items-center rounded-lg ${background} ${textColor}`}
                    >
                      <Icon className="size-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm leading-tight font-semibold text-default-950">
                        {label}
                      </h2>
                      <p className={`mt-1.5 text-2xl font-bold tabular-nums ${textColor}`}>
                        {formatRate(count, report.employeeWorkDays)}
                      </p>
                      <p className="mt-1 text-xs text-default-600">
                        {formatCount.format(count)} hari
                      </p>
                    </div>
                  </div>
                  <div
                    className="mt-3 h-1.5 overflow-hidden rounded-full bg-default-200"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        backgroundColor: color,
                        width: report.employeeWorkDays
                          ? `${(count * 100) / report.employeeWorkDays}%`
                          : '0%',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid gap-3 @4xl:grid-cols-2">
            <DistributionChart report={report} />
            <AttendanceTrend days={report.daily} />
          </div>

          <EmployeeAttendanceTable rows={report.rows} dates={dashboard.dates} />
        </>
      ) : (
        <section
          className="rounded-xl border border-default-200 bg-card p-6 text-center shadow-sm"
          aria-labelledby="dashboard-empty"
        >
          <h2 id="dashboard-empty" className="text-base font-semibold text-default-950">
            {dashboard?.rangeTooLong
              ? 'Pilih periode hingga 366 hari'
              : dashboard
                ? 'Belum ada hari kerja pada periode ini'
                : 'Belum ada periode absensi'}
          </h2>
          <Link
            href={
              dashboard
                ? { pathname: '/periode-absensi', query: { periode: dashboard.period.id } }
                : '/periode-absensi'
            }
            className="btn mt-4 bg-primary text-white"
          >
            Buka Periode Absensi
          </Link>
        </section>
      )}
    </>
  );
}
