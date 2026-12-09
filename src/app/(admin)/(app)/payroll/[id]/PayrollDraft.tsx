'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { overtimeLabels, type AttendanceOvertime } from '../../periode-absensi/overtime';
import PayTypeFilters from '../../periode-absensi/PayTypeFilters';
import {
  getEmployeePayType,
  type EmployeePayTypes,
  type PayTypeFilter,
} from '../../periode-absensi/payTypes';
import { savePayrollDraft, savePayrollPtkp } from '../actions';
import {
  calculatePayroll,
  defaultComponents,
  maxRupiah,
  rateFields,
  resolvePayrollRates,
  rupiah,
  type PayrollComponents,
  type PayrollConfig,
  type PayrollEmployee,
} from '../payrollData';
import { isPtkpStatus, type PtkpStatus } from '../pph21';

import PayrollComponentsDialog from './PayrollComponentsDialog';
import PtkpEditor from './PtkpEditor';

const payColumns = [
  { key: 'basePay', label: 'Gaji Pokok' },
  { key: 'allowance', label: 'Tunjangan' },
  { key: 'incentive', label: 'Insentif Pencapaian Target' },
  { key: 'baseSubtotal', label: 'Gaji Pokok + Tunjangan + Insentif' },
  { key: 'overtime', label: 'Subtotal Lembur' },
  { key: 'gross', label: 'Subtotal Upah' },
  { key: 'otherDeduction', label: 'Potongan' },
  { key: 'net', label: 'Gaji Diterima' },
] as const;

const monthlyPayColumns = [
  { key: 'basePay', label: 'Gaji Pokok' },
  { key: 'allowance', label: 'Tunjangan' },
  { key: 'gross', label: 'Total Upah' },
  { key: 'dailyWage', label: 'Upah per Hari' },
  { key: 'dailyAllowance', label: 'Tunjangan per Hari' },
  { key: 'attendanceDeduction', label: 'Potongan Absensi' },
  { key: 'salarySubtotal', label: 'Subtotal Gaji' },
] as const;

const employeeNameOrder = new Intl.Collator('id', { sensitivity: 'base', numeric: true });

function formatDuration(minutes: number) {
  if (!minutes) return '—';
  const hours = Math.floor(minutes / 60);
  return [hours ? `${hours} j` : '', minutes % 60 ? `${minutes % 60} m` : '']
    .filter(Boolean)
    .join(' ');
}

export default function PayrollDraft({
  periodId,
  employees,
  assignments,
  overtimeEntries,
  initialConfig,
  initialVersion,
}: {
  periodId: string;
  employees: PayrollEmployee[];
  assignments: EmployeePayTypes;
  overtimeEntries: AttendanceOvertime[];
  initialConfig: PayrollConfig;
  initialVersion: number;
}) {
  const [rates, setRates] = useState(() => resolvePayrollRates(initialConfig, assignments));
  const [adjustments, setAdjustments] = useState(
    () =>
      new Map(initialConfig.employees.map(({ employeeId, components }) => [employeeId, components]))
  );
  const [version, setVersion] = useState(initialVersion);
  const [activeEmployee, setActiveEmployee] = useState<string | null>(null);
  const [payTypeFilter, setPayTypeFilter] = useState<PayTypeFilter>('ALL');
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const monthlyView = payTypeFilter === 'BULANAN';
  const dailyView = payTypeFilter === 'HARIAN';
  const amountColumns = monthlyView ? monthlyPayColumns : payColumns;
  const columns = [
    'Pegawai',
    'Skema',
    'Hari hadir',
    ...(monthlyView ? ['POT'] : ['Durasi L', 'Durasi LB']),
    ...amountColumns.map(column => column.label),
    'Komponen',
  ];
  const rows = employees.map(employee => {
    const payType = getEmployeePayType(assignments, employee.employeeId);
    const saved = adjustments.get(employee.employeeId) ?? defaultComponents;
    const scheme = payType ? (payType === 'BULANAN' ? 'monthly' : 'daily') : saved.scheme;
    const components = { ...saved, scheme };
    const potDays = payType === 'BULANAN' ? employee.potDays : undefined;
    return {
      employee,
      payType,
      components,
      potDays,
      result: {
        ...calculatePayroll(employee, rates, components, potDays),
        allowance: components.allowance,
        otherDeduction: components.otherDeduction,
      },
    };
  });
  const selected = rows.find(({ employee }) => employee.employeeId === activeEmployee);
  const payTypeCounts = { ALL: rows.length, HARIAN: 0, BULANAN: 0, UNASSIGNED: 0 };
  for (const { payType } of rows) payTypeCounts[payType ?? 'UNASSIGNED']++;
  const groupedRows = rows.filter(
    ({ payType }) => payTypeFilter === 'ALL' || (payType ?? 'UNASSIGNED') === payTypeFilter
  );
  const missingMonthlyBase = groupedRows.some(
    ({ components }) => components.scheme === 'monthly' && !rates.monthlyBase
  );
  const gross = groupedRows.reduce((total, row) => total + row.result.gross, 0);
  const totalAfterDeductions = groupedRows.reduce(
    (total, { result }) => total + (monthlyView ? result.salarySubtotal : result.net),
    0
  );
  const query = search.trim().toLowerCase();
  const visibleRows = groupedRows
    .filter(({ employee }) =>
      `${employee.name} ${employee.employeeId}`.toLowerCase().includes(query)
    )
    .sort(
      ({ employee: a }, { employee: b }) =>
        employeeNameOrder.compare(a.name.trim() || a.employeeId, b.name.trim() || b.employeeId) ||
        employeeNameOrder.compare(a.employeeId, b.employeeId)
    );
  const namesById = new Map(employees.map(({ employeeId, name }) => [employeeId, name]));
  const sortedOvertime = [...overtimeEntries].sort(
    (a, b) =>
      employeeNameOrder.compare(
        namesById.get(a.employeeId)?.trim() || a.employeeId,
        namesById.get(b.employeeId)?.trim() || b.employeeId
      ) ||
      b.date.localeCompare(a.date) ||
      employeeNameOrder.compare(a.employeeId, b.employeeId) ||
      a.type.localeCompare(b.type)
  );

  async function persistDraft(edit?: { employeeId: string; components: PayrollComponents }) {
    if (pending) return false;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const config = {
        rates,
        employees: rows.flatMap(({ employee, payType, components }) => {
          const { employeeId } = employee;
          if (edit?.employeeId === employeeId) return [{ employeeId, components: edit.components }];
          return payType || adjustments.has(employeeId) ? [{ employeeId, components }] : [];
        }),
      };
      setVersion(await savePayrollDraft(periodId, version, config));
      if (edit) {
        setAdjustments(previous => new Map(previous).set(edit.employeeId, edit.components));
      }
      setMessage('Draf payroll tersimpan.');
      return true;
    } catch {
      setError(
        'Draf gagal disimpan. Periksa nilai yang diisi atau muat ulang jika draf diubah di tempat lain.'
      );
      return false;
    } finally {
      setPending(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void persistDraft();
  }

  async function persistPtkp(changes: { employeeId: string; ptkp: PtkpStatus | null }[]) {
    setPending(true);
    setMessage('');
    setError('');
    try {
      setVersion(await savePayrollPtkp(periodId, version, changes));
      setAdjustments(previous => {
        const next = new Map(previous);
        for (const { employeeId, ptkp } of changes) {
          next.set(employeeId, { ...(next.get(employeeId) ?? defaultComponents), ptkp });
        }
        return next;
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <PtkpEditor
        periodId={periodId}
        hasDraft={version > 0}
        pending={pending}
        onSave={persistPtkp}
        employees={employees.map(({ employeeId, name }) => {
          const ptkp = adjustments.get(employeeId)?.ptkp;
          return { employeeId, name, ptkp: isPtkpStatus(ptkp) ? ptkp : null };
        })}
      />
      <details className="card mb-5 min-w-0">
        <summary className="cursor-pointer px-5 py-4 font-semibold text-heading">
          Rincian Lembur ({overtimeEntries.length})
        </summary>
        {sortedOvertime.length ? (
          <div
            className="max-h-80 overflow-auto border-t border-default-200"
            tabIndex={0}
            role="region"
            aria-label="Tabel rincian lembur"
          >
            <table className="w-full text-start text-sm">
              <thead className="sticky top-0 bg-default-100">
                <tr>
                  <th scope="col" className="px-3 py-2 text-start">
                    Tanggal
                  </th>
                  <th scope="col" className="px-3 py-2 text-start">
                    Pegawai
                  </th>
                  <th scope="col" className="px-3 py-2 text-start">
                    Jenis
                  </th>
                  <th scope="col" className="px-3 py-2 text-end">
                    Durasi
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-default-200">
                {sortedOvertime.map(({ employeeId, date, type, minutes }) => (
                  <tr key={JSON.stringify([employeeId, date, type])}>
                    <td className="whitespace-nowrap px-3 py-2">
                      {date.split('-').reverse().join('/')}
                    </td>
                    <td className="px-3 py-2">
                      {namesById.get(employeeId) || employeeId}
                      {namesById.get(employeeId) && (
                        <span className="block text-xs text-default-500">{employeeId}</span>
                      )}
                    </td>
                    <td className="px-3 py-2">{overtimeLabels[type]}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-end">
                      {formatDuration(minutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="border-t border-default-200 px-5 py-3 text-sm text-default-600">
            Belum ada catatan lembur untuk periode ini.
          </p>
        )}
      </details>
      <form onSubmit={save} className="space-y-5">
        <fieldset disabled={pending} className="min-w-0 space-y-5">
          <section className="card" aria-labelledby="rates-heading">
            <div className="card-header flex-wrap gap-2">
              <h2 id="rates-heading" className="font-semibold text-heading">
                Tarif Payroll
              </h2>
              <button type="submit" className="btn btn-sm bg-primary text-white">
                {pending ? 'Menyimpan…' : 'Simpan Draf'}
              </button>
            </div>
            <div className="card-body space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {rateFields.map(({ key, label }) => (
                  <label key={key} className="block space-y-1 text-sm">
                    <span className="font-medium">{label} (Rp)</span>
                    <input
                      type="number"
                      min={key === 'daily' ? 1 : 0}
                      max={maxRupiah}
                      step={1}
                      required
                      className="form-input tabular-nums"
                      value={rates[key] || (key === 'daily' ? '' : 0)}
                      onChange={event => {
                        setMessage('');
                        setRates(previous => ({ ...previous, [key]: Number(event.target.value) }));
                      }}
                    />
                  </label>
                ))}
              </div>
              <label className="block max-w-sm space-y-1 text-sm">
                <span className="font-medium">Gaji pokok bulanan (Rp)</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={maxRupiah}
                  step={1}
                  className="form-input tabular-nums"
                  placeholder="Masukkan gaji pokok"
                  value={rates.monthlyBase || ''}
                  onChange={event => {
                    setMessage('');
                    setRates(previous => ({
                      ...previous,
                      monthlyBase: Number(event.target.value),
                    }));
                  }}
                />
                <span className="block text-xs text-default-600">
                  Berlaku untuk semua pegawai Bulanan di periode ini.
                </span>
              </label>
              {message && (
                <p role="status" className="text-sm text-success">
                  {message}
                </p>
              )}
              {error && !selected && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
            </div>
          </section>
          <section className="card" aria-labelledby="payroll-detail-heading">
            <div className="card-header flex-wrap gap-3">
              <div>
                <h2 id="payroll-detail-heading" className="font-semibold text-heading">
                  Draf Gaji
                </h2>
                <p className="text-sm text-default-500">
                  {groupedRows.length} pegawai ·{' '}
                  {monthlyView
                    ? 'Subtotal Gaji sudah dikurangi potongan absensi.'
                    : 'Pilih Atur Komponen untuk mengisi tunjangan, NIK, dan rekening.'}
                </p>
              </div>
              <input
                type="search"
                className="form-input form-input-sm sm:w-60!"
                aria-label="Cari nama atau ID pegawai"
                placeholder="Cari nama atau ID pegawai"
                value={search}
                onChange={event => setSearch(event.target.value)}
              />
            </div>
            <div className="px-5 py-3">
              <PayTypeFilters
                value={payTypeFilter}
                onChange={setPayTypeFilter}
                counts={payTypeCounts}
              />
            </div>
            {payTypeCounts.UNASSIGNED > 0 && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 bg-warning/10 px-5 py-3 text-sm">
                <p>
                  {payTypeCounts.UNASSIGNED} pegawai perlu ditetapkan sebagai Harian atau Bulanan.
                </p>
                <Link
                  href={`/periode-absensi/${periodId}/rekap?pengupahan=atur`}
                  className="font-medium underline"
                >
                  Atur Jenis Pengupahan
                </Link>
              </div>
            )}
            <dl className="grid gap-3 border-b border-default-200 px-5 py-3 sm:grid-cols-2">
              <div className="rounded-lg bg-default-100 px-4 py-3">
                <dt className="text-sm text-default-600">Total kotor</dt>
                <dd className="mt-1 font-semibold tabular-nums">{rupiah.format(gross)}</dd>
              </div>
              <div className="rounded-lg bg-default-100 px-4 py-3">
                <dt className="text-sm text-default-600">
                  {monthlyView ? 'Total subtotal gaji' : 'Total diterima'}
                </dt>
                <dd className="mt-1 font-semibold tabular-nums">
                  {rupiah.format(totalAfterDeductions)}
                </dd>
              </div>
            </dl>
            {missingMonthlyBase && (
              <p className="bg-warning/10 px-5 py-3 text-sm">
                Ada pegawai bulanan dengan gaji pokok Rp0. Isi Gaji pokok bulanan di Tarif Payroll.
              </p>
            )}
            <div
              className="max-h-[65vh] min-w-0 max-w-full overflow-auto"
              tabIndex={0}
              role="region"
              aria-label="Tabel draf payroll"
            >
              <table className="min-w-full divide-y divide-default-200 text-sm">
                <thead className="sticky top-0 z-20 bg-default-100 text-default-800">
                  <tr>
                    {columns.map((column, index) => (
                      <th
                        key={column}
                        scope="col"
                        className={`px-3 py-3 font-medium ${index === 0 ? 'bg-default-100 text-start sm:sticky sm:start-0' : index < 5 ? 'whitespace-nowrap text-center' : 'min-w-28 text-end'}`}
                      >
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-default-200">
                  {visibleRows.map(({ employee, components, potDays, result }) => {
                    const { employeeId, name, position } = employee;
                    const label = name || employeeId;
                    return (
                      <tr key={employeeId} className="whitespace-nowrap">
                        <th
                          scope="row"
                          className="min-w-40 max-w-52 whitespace-normal break-words bg-card px-3 py-3 text-start font-medium sm:sticky sm:start-0 sm:z-10"
                        >
                          {label}
                          {position && (
                            <span className="block text-xs font-normal text-default-500">
                              {position}
                            </span>
                          )}
                        </th>
                        <td className="px-3 py-2 text-center">
                          {components.scheme === 'monthly' ? 'Bulanan' : 'Harian'}
                        </td>
                        <td className="px-3 py-2 text-center tabular-nums">{employee.workDays}</td>
                        {monthlyView ? (
                          <td className="px-3 py-2 text-center tabular-nums">{potDays}</td>
                        ) : (
                          <>
                            <td className="px-3 py-2 text-center tabular-nums">
                              {formatDuration(employee.minutesL)}
                            </td>
                            <td className="px-3 py-2 text-center tabular-nums">
                              {formatDuration(employee.minutesLB)}
                            </td>
                          </>
                        )}
                        {amountColumns.map(({ key }) => {
                          const manual = key === 'allowance' || key === 'otherDeduction';
                          const value = result[key];
                          return (
                            <td
                              key={key}
                              className={`px-3 py-2 text-end tabular-nums ${key === 'gross' || key === 'salarySubtotal' || key === 'net' ? 'font-semibold' : ''}`}
                            >
                              {manual && !value ? '–' : rupiah.format(value)}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-end">
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-label={`Atur komponen ${label}`}
                            className="btn btn-sm border border-default-200"
                            onClick={() => {
                              setError('');
                              setActiveEmployee(employeeId);
                            }}
                          >
                            Atur Komponen
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {visibleRows.length === 0 && (
                    <tr>
                      <td colSpan={columns.length} className="p-5 text-center text-default-500">
                        Pegawai tidak ditemukan.
                      </td>
                    </tr>
                  )}
                </tbody>
                {(monthlyView || dailyView) && visibleRows.length > 0 && (
                  <tfoot className="border-t border-default-200 bg-default-100 font-semibold">
                    <tr>
                      <th
                        scope="row"
                        colSpan={monthlyView ? 4 : 2}
                        className="px-3 py-3 text-start"
                      >
                        Total hasil tampil
                      </th>
                      {dailyView && (
                        <>
                          <td className="px-3 py-3 text-center tabular-nums">
                            {visibleRows.reduce((sum, { employee }) => sum + employee.workDays, 0)}
                          </td>
                          {(['minutesL', 'minutesLB'] as const).map(key => (
                            <td
                              key={key}
                              className="whitespace-nowrap px-3 py-3 text-center tabular-nums"
                            >
                              {formatDuration(
                                visibleRows.reduce((sum, { employee }) => sum + employee[key], 0)
                              )}
                            </td>
                          ))}
                        </>
                      )}
                      {amountColumns.map(({ key }) => (
                        <td key={key} className="whitespace-nowrap px-3 py-3 text-end tabular-nums">
                          {key === 'dailyWage' || key === 'dailyAllowance'
                            ? '–'
                            : rupiah.format(
                                visibleRows.reduce((sum, { result }) => sum + result[key], 0)
                              )}
                        </td>
                      ))}
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>
        </fieldset>
      </form>
      {selected && (
        <PayrollComponentsDialog
          key={selected.employee.employeeId}
          employee={selected.employee}
          rates={rates}
          initialComponents={selected.components}
          schemeLocked={Boolean(selected.payType)}
          potDays={selected.potDays}
          pending={pending}
          error={error}
          onSave={components =>
            persistDraft({ employeeId: selected.employee.employeeId, components })
          }
          onClose={() => setActiveEmployee(null)}
        />
      )}
    </>
  );
}
