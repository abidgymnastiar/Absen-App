import PageBreadcrumb from '@/components/PageBreadcrumb';
import { prisma } from '@/lib/prisma';
import type { Metadata } from 'next';
import Link from 'next/link';
import {
  LuArrowUpRight,
  LuCalendarClock,
  LuCalendarDays,
  LuCalendarRange,
  LuCheck,
  LuChevronDown,
  LuInfo,
  LuUsers,
} from 'react-icons/lu';
import {
  calculatePayroll,
  defaultComponents,
  getPayrollEmployees,
  resolvePayrollRates,
  rupiah,
  type PayrollComponents,
  type PayrollConfig,
} from '../payroll/payrollData';
import { isPtkpStatus } from '../payroll/pph21';
import { requirePayrollSession } from '../payroll/requirePayrollSession';
import {
  getAttendanceOvertimes,
  getEmployeePayTypes,
  getPeriod,
  getPeriods,
} from '../periode-absensi/db';
import { getEmployeePayType } from '../periode-absensi/payTypes';
import { calculateSalarySubmission } from './salarySubmission';

export const metadata: Metadata = { title: 'Pengajuan Gaji' };
export const dynamic = 'force-dynamic';

const columns = [
  'No',
  'ID',
  'Nama Karyawan',
  'Bagian',
  'Hari Kerja',
  'Jam Lembur',
  'LB',
  'Gaji Kotor',
  'Lembur',
  'Tunjangan',
  'Potongan',
  'Gaji',
  'Total Gaji',
  'BPJS Ketenagakerjaan',
  'BPJS Kesehatan',
  'Potongan Kesalahan Produksi',
  'Keterangan Potongan',
  'POT PPh 21 TER/Bulan',
  'Gaji Diterima',
  'NIK',
  'Nomor Rekening',
  'Bank',
  'Nama Pemilik Rekening',
];

const hours = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 2 });
const emptyCell = '—';
const takeHomePayColumn = columns.indexOf('Gaji Diterima');

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  await requirePayrollSession();
  const [{ periode }, periods, drafts] = await Promise.all([
    searchParams,
    getPeriods(),
    prisma.payrollDraft.findMany({ select: { dataGroupId: true } }),
  ]);
  const draftIds = new Set(drafts.map(draft => draft.dataGroupId.toString()));
  const draftPeriods = periods.filter(period => draftIds.has(period.id));
  const selected = periods.find(period => period.id === periode) ?? draftPeriods[0] ?? periods[0];

  return (
    <main className="min-w-0">
      <PageBreadcrumb title="Pengajuan Gaji" subtitle="Absensi & Penggajian" />
      <section className="card min-w-0" aria-labelledby="saved-drafts-heading">
        <div className="flex flex-col gap-4 rounded-t-xl border-b border-default-200 bg-linear-to-r from-primary/10 to-card px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <LuCalendarDays className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="saved-drafts-heading"
                className="break-words text-lg font-semibold text-heading"
              >
                {selected?.name ?? 'Draf Gaji Tersimpan'}
              </h2>
              {selected?.startDate && (
                <p className="text-sm text-default-600">
                  {selected.start} – {selected.end}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selected && periods.length > 1 && (
              <details key={selected.id} className="group relative w-full sm:w-auto">
                <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 rounded-lg border border-default-200 bg-card px-3 text-sm font-medium text-heading hover:border-primary/40 focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
                  Ganti periode
                  <LuChevronDown
                    className="size-4 text-default-600 group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <ul
                  aria-label="Periode penggajian"
                  className="absolute top-full right-0 left-0 z-30 mt-2 max-h-72 overflow-auto rounded-xl border border-default-200 bg-card p-1.5 shadow-lg sm:left-auto sm:w-72"
                >
                  {periods.map(period => {
                    const isSelected = period.id === selected.id;
                    const description = (
                      <div className="min-w-0">
                        <span className="block break-words text-sm font-medium">{period.name}</span>
                        <span className="mt-0.5 block text-xs text-default-600">
                          {period.startDate && `${period.start} – ${period.end} · `}
                          {draftIds.has(period.id) ? 'Draf tersimpan' : 'Belum ada draf'}
                        </span>
                      </div>
                    );
                    return (
                      <li key={period.id}>
                        {isSelected ? (
                          <div
                            aria-current="true"
                            className="flex items-center justify-between gap-3 rounded-lg bg-primary/10 px-3 py-2 text-primary"
                          >
                            {description}
                            <LuCheck className="size-4 shrink-0" aria-hidden="true" />
                          </div>
                        ) : (
                          <Link
                            href={{ pathname: '/pengajuan-gaji', query: { periode: period.id } }}
                            className="block rounded-lg px-3 py-2 text-heading hover:bg-default-100 focus-visible:outline-2 focus-visible:outline-primary"
                          >
                            {description}
                          </Link>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </details>
            )}
            <Link
              href={selected ? `/payroll/${selected.id}` : '/payroll'}
              className="btn min-h-10 w-fit gap-2 rounded-lg bg-primary px-4 text-white"
            >
              {selected ? 'Buka Draf Gaji' : 'Buka Penggajian'}
              <LuArrowUpRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
        {selected && draftIds.has(selected.id) ? (
          <PayrollTable periodId={selected.id} />
        ) : (
          <p className="card-body text-sm text-default-600">
            {selected
              ? 'Belum ada draf untuk periode ini. Pilih Buka Draf Gaji, lalu simpan draf untuk menampilkan rincian.'
              : 'Belum ada periode absensi.'}
          </p>
        )}
      </section>
    </main>
  );
}

async function PayrollTable({ periodId }: { periodId: string }) {
  const dataGroupId = BigInt(periodId);
  const [data, draft, overtime, assignments] = await Promise.all([
    getPeriod(periodId),
    prisma.payrollDraft.findUnique({ where: { dataGroupId } }),
    getAttendanceOvertimes(dataGroupId),
    getEmployeePayTypes(dataGroupId),
  ]);
  if (!data || !draft) return <p className="card-body">Draf gaji tidak tersedia.</p>;

  const { period, records, corrections, holidaySchedules } = data;
  const employees = getPayrollEmployees(period, records, corrections, holidaySchedules, overtime);
  const config = draft.config as PayrollConfig;
  const rates = resolvePayrollRates(config, assignments);
  const adjustments = new Map(
    config.employees.map(({ employeeId, components }) => [employeeId, components])
  );
  const missingPtkpCount = employees.filter(
    ({ employeeId }) => !isPtkpStatus(adjustments.get(employeeId)?.ptkp)
  ).length;
  const departments = new Map<string, string>();
  for (const { employeeId, department } of records) {
    if (department && !departments.has(employeeId)) departments.set(employeeId, department);
  }
  const sites = [...new Set(records.map(record => record.site).filter(Boolean))];

  const counts = { HARIAN: 0, BULANAN: 0, UNASSIGNED: 0 };
  for (const { employeeId } of employees) {
    counts[getEmployeePayType(assignments, employeeId) ?? 'UNASSIGNED']++;
  }
  const summary = [
    {
      label: 'Total pegawai',
      count: employees.length,
      icon: LuUsers,
      color: 'text-info bg-info/10',
    },
    {
      label: 'Harian',
      count: counts.HARIAN,
      icon: LuCalendarDays,
      color: 'text-success bg-success/10',
    },
    {
      label: 'Bulanan',
      count: counts.BULANAN,
      icon: LuCalendarRange,
      color: 'text-secondary bg-secondary/10',
    },
    {
      label: 'Belum ditentukan',
      count: counts.UNASSIGNED,
      icon: LuCalendarClock,
      color: 'text-warning bg-warning/10',
    },
  ] as const;

  return (
    <>
      {missingPtkpCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-default-200 bg-warning/10 px-4 py-3 sm:px-6">
          <p className="text-sm text-heading">
            {missingPtkpCount} pegawai belum punya status PTKP. Gaji mereka ditampilkan sebelum PPh
            21.
          </p>
          <Link
            href={{
              pathname: '/payroll',
              query: { periode: periodId, ptkp: 'atur' },
              hash: 'ptkp',
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline underline-offset-2"
          >
            Lengkapi PTKP
            <LuArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      )}
      <div className="grid grid-cols-1 gap-5 px-4 py-5 sm:px-6 md:grid-cols-2 lg:grid-cols-4">
        {summary.map(({ label, count, icon: Icon, color }) => (
          <div key={label} className="card">
            <div className="card-body flex items-center gap-3">
              <span className={`btn ${color} flex size-12 shrink-0 items-center justify-center`}>
                <Icon size={24} aria-hidden="true" />
              </span>
              <dl className="flex min-w-0 flex-col">
                <dt className="text-default-500">{label}</dt>
                <dd className="order-first mb-1 text-base font-semibold text-heading tabular-nums">
                  {count}
                </dd>
              </dl>
            </div>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 px-4 pb-3 sm:px-6">
        <div className="min-w-0">
          <h3 className="font-semibold text-heading">Rincian gaji pegawai</h3>
          {sites.length > 0 && (
            <p className="break-words text-sm text-default-600">{sites.join(', ')}</p>
          )}
        </div>
        <p className="text-xs text-default-600">Geser tabel untuk melihat semua kolom.</p>
      </div>
      <div
        className="max-h-[65vh] overflow-auto border-y border-default-200 focus-visible:outline-2 focus-visible:outline-primary"
        tabIndex={0}
        role="region"
        aria-label="Tabel rincian pengajuan gaji"
      >
        <table className="min-w-full border-separate border-spacing-0 text-sm">
          <thead className="sticky top-0 z-10">
            <tr>
              {columns.map((column, index) => (
                <th
                  key={column}
                  scope="col"
                  className={`min-w-20 border-b border-r border-default-200 px-3 py-3 text-start text-xs font-semibold ${index === 2 ? 'sticky left-0 z-10 bg-default-100 text-heading' : index === takeHomePayColumn ? 'bg-blue-100 text-blue-950' : 'bg-default-100 text-heading'}`}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {employees.map((employee, index) => {
              const { employeeId, name, workDays, minutesL, minutesLB } = employee;
              const payType = getEmployeePayType(assignments, employeeId);
              const saved: PayrollComponents = adjustments.get(employeeId) ?? defaultComponents;
              const payment = saved.paymentDetails;
              const scheme =
                payType === 'BULANAN' ? 'monthly' : payType === 'HARIAN' ? 'daily' : saved.scheme;
              const result = calculatePayroll(
                employee,
                rates,
                { ...saved, scheme },
                payType === 'BULANAN' ? employee.potDays : undefined
              );
              const { employmentBpjs, healthBpjs, pph21, takeHomePay } = calculateSalarySubmission(
                result.net,
                saved,
                0
              );
              const values = [
                index + 1,
                employeeId,
                name || emptyCell,
                departments.get(employeeId) || employee.position || emptyCell,
                workDays,
                hours.format(minutesL / 60),
                hours.format(minutesLB / 60),
                rupiah.format(result.basePay),
                rupiah.format(result.overtime),
                rupiah.format(saved.allowance),
                rupiah.format(result.deductions),
                rupiah.format(result.baseSubtotal - result.deductions),
                rupiah.format(result.net),
                rupiah.format(employmentBpjs),
                rupiah.format(healthBpjs),
                emptyCell,
                emptyCell,
                pph21 ? (
                  <>
                    {rupiah.format(pph21.amount)}
                    <span className="block text-xs text-default-600">
                      {saved.ptkp} · {percent.format(pph21.rate)}
                    </span>
                  </>
                ) : (
                  <span className="text-xs text-default-600">PTKP belum diisi</span>
                ),
                <>
                  {rupiah.format(takeHomePay)}
                  {!pph21 && (
                    <span className="block text-xs font-normal text-default-600">
                      Sebelum PPh 21
                    </span>
                  )}
                </>,
                payment?.nik || emptyCell,
                payment?.accountNumber || emptyCell,
                payment?.bank || emptyCell,
                payment?.accountHolder || emptyCell,
              ];
              return (
                <tr
                  key={employeeId}
                  className="group bg-card even:bg-default-50 hover:bg-default-100"
                >
                  {values.map((value, column) => (
                    <td
                      key={columns[column]}
                      className={`whitespace-nowrap border-b border-r border-default-200 px-3 py-2.5 ${column === 2 ? 'sticky left-0 bg-card font-medium group-even:bg-default-50 group-hover:bg-default-100' : column === takeHomePayColumn ? 'font-semibold text-primary' : ''} ${column >= 4 && column <= takeHomePayColumn && columns[column] !== 'Keterangan Potongan' ? 'text-end tabular-nums' : ''}`}
                    >
                      {value}
                    </td>
                  ))}
                </tr>
              );
            })}
            {employees.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="p-5 text-center">
                  Belum ada pegawai di periode ini.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="flex items-start gap-2 px-4 py-3 text-xs text-default-600 sm:px-6">
        <LuInfo className="size-4 shrink-0" aria-hidden="true" />
        <span>Potongan produksi yang belum tersedia dihitung Rp0.</span>
      </p>
    </>
  );
}
