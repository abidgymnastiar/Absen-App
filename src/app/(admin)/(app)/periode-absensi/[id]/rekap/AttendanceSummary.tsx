'use client';

import { useRef, useState } from 'react';
import { LuCalendarDays, LuClock, LuDownload, LuSearch } from 'react-icons/lu';
import {
  getEmployeePayType,
  payTypeLabels,
  type EmployeePayTypes,
  type PayTypeFilter,
} from '../../payTypes';
import type { Period } from '../../periods';
import AttendanceSummaryCards from '../AttendanceSummaryCards';
import {
  attendanceDayKey,
  dailyIndicators,
  dailyIndicatorEntries,
  type AttendanceStatus,
  getAttendanceScans,
  getDuplicateAttendance,
  isScheduledHoliday,
  type AttendanceHolidaySchedule,
  type Attendance,
} from '../attendanceData';
import AttendanceDayDialog from './AttendanceDayDialog';
import AttendanceHolidayDialog from './AttendanceHolidayDialog';
import AttendanceOvertimeDialog from './AttendanceOvertimeDialog';
import {
  formatOvertimeDuration,
  getOvertimeDayStatuses,
  overtimeLabels,
  type AttendanceOvertime,
  type OvertimeType,
} from '../../overtime';
import { exportAttendance } from './exportAttendance';

const employeeNameOrder = new Intl.Collator('id', { sensitivity: 'base', numeric: true });
const overtimeColumns = ['L', 'LB'] as const;
const additionalRecapColumns = [
  {
    label: 'Absen belum lengkap',
    statuses: ['belum absen keluar', 'belum absen masuk', 'absen belum lengkap'],
    color: 'bg-warning/15 text-default-900',
  },
  { label: 'Libur', statuses: ['libur'], color: dailyIndicators.L.color },
  { label: 'Sakit', statuses: ['s', 'sakit'], color: 'bg-default-100 text-default-800' },
  {
    label: 'Izin / Tidak hadir',
    statuses: ['i', 'izin', 'a', 'tidak hadir'],
    color: 'bg-default-100 text-default-800',
  },
];

type DaySelection = {
  employeeId: string;
  employeeName: string;
  date: string;
  type?: string;
};

export default function AttendanceSummary({
  period,
  records,
  corrections,
  permissionNotes,
  holidaySchedules,
  overtimeEntries,
  assignments,
}: {
  period: Period;
  records: Attendance[];
  corrections: Record<string, AttendanceStatus>;
  permissionNotes: Record<string, string>;
  holidaySchedules: AttendanceHolidaySchedule[];
  overtimeEntries: AttendanceOvertime[];
  assignments: EmployeePayTypes;
}) {
  const [overtimeTarget, setOvertimeTarget] = useState<{
    date: string;
    employeeId?: string;
    initialType?: OvertimeType;
  } | null>(null);
  const [overtimeMessage, setOvertimeMessage] = useState('');
  const overtimeButton = useRef<HTMLButtonElement>(null);
  const [holidayOpen, setHolidayOpen] = useState(false);
  const [holidayMessage, setHolidayMessage] = useState('');
  const holidayButton = useRef<HTMLButtonElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');
  const [showDaily, setShowDaily] = useState(false);
  const [payTypeFilter, setPayTypeFilter] = useState<PayTypeFilter>('ALL');
  const [query, setQuery] = useState('');
  const [selection, setSelection] = useState<DaySelection | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const [from, setFrom] = useState<string>(period.startDate);
  const [to, setTo] = useState(() => {
    if (!period.startDate) return '';
    const limit = new Date(period.startDate);
    limit.setUTCDate(limit.getUTCDate() + 30);
    const firstMonth = limit.toISOString().slice(0, 10);
    return firstMonth < period.endDate ? firstMonth : period.endDate;
  });
  const dates: string[] = [];
  const first = from > period.startDate ? from : period.startDate;
  const last = to < period.endDate ? to : period.endDate;
  const cursor = new Date(first);
  const rangeTooLong = Date.parse(last) - cursor.getTime() >= 366 * 86_400_000;
  if (first && last && !rangeTooLong && !Number.isNaN(cursor.getTime())) {
    while (cursor.toISOString().slice(0, 10) <= last) {
      dates.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const roster = new Map<
    string,
    {
      name: string;
      position: string;
      days: Map<string, string>;
      automaticDays: Map<string, string>;
    }
  >();
  const dateSet = new Set(dates);
  const { byEmployee: scansByEmployee, workDates } = getAttendanceScans(records);
  const { byEmployee: duplicatesByEmployee, duplicateDayCount } = getDuplicateAttendance(
    records,
    dateSet,
    workDates
  );
  let scanCount = 0;
  const loggedDates = new Set<string>();
  for (const record of records) {
    const employee = roster.get(record.employeeId) ?? {
      name: record.employeeName,
      position: record.position,
      days: new Map<string, string>(),
      automaticDays: new Map<string, string>(),
    };
    if (!employee.position) employee.position = record.position;
    roster.set(record.employeeId, employee);
    if (dateSet.has(record.date)) {
      loggedDates.add(record.date);
      scanCount++;
    }
    const workDate = workDates.get(record.id) ?? record.date;
    if (dateSet.has(workDate)) {
      const type = record.attendanceType.trim().toLowerCase();
      const scans = scansByEmployee.get(record.employeeId)?.get(workDate);
      const isAbsent = [
        'a',
        'alpa',
        'absen',
        'alpha',
        'off',
        'tidak hadir',
        'tidak masuk',
      ].includes(type);
      let status = record.attendanceType;
      if (scans?.masuk && scans.keluar) status = 'Hadir';
      else if (scans?.masuk) status = 'Belum absen keluar';
      else if (scans?.keluar) status = 'Belum absen masuk';
      else if (type === 'hadir') status = 'Absen belum lengkap';
      else if (isAbsent) status = 'Tidak hadir';
      else if (type === 'l' || type === 'libur') status = 'Libur';
      else if (type === 'i' || type === 'izin') status = 'Izin';
      if (type || !employee.automaticDays.has(workDate)) {
        employee.automaticDays.set(workDate, status);
      }
      if (type || !employee.days.has(workDate)) employee.days.set(workDate, status);
    }
  }

  const holidayByEmployee = new Map(
    holidaySchedules.map(({ employeeId, weekday }) => [employeeId, weekday])
  );
  const effectiveCorrections = { ...corrections };
  for (const [employeeId, weekday] of holidayByEmployee) {
    if (!roster.has(employeeId)) continue;
    for (const date of dates) {
      if (isScheduledHoliday(date, weekday)) {
        const key = attendanceDayKey(employeeId, date);
        effectiveCorrections[key] ??= 'L';
      }
    }
  }

  for (const [key, correction] of Object.entries(effectiveCorrections)) {
    const [employeeId, date] = JSON.parse(key) as [string, string];
    if (dateSet.has(date))
      roster.get(employeeId)?.days.set(date, dailyIndicators[correction].status);
  }

  const sortedRoster = [...roster].sort(
    ([aId, a], [bId, b]) =>
      employeeNameOrder.compare(a.name.trim() || aId, b.name.trim() || bId) ||
      employeeNameOrder.compare(aId, bId)
  );
  const periodEmployees = sortedRoster.filter(([id]) => id.trim());
  const employees = sortedRoster.filter(
    ([id, employee]) =>
      (payTypeFilter === 'ALL' ||
        (getEmployeePayType(assignments, id) ?? 'UNASSIGNED') === payTypeFilter) &&
      `${id} ${employee.name}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  const visibleDates = showDaily
    ? dates.map(date => ({ date, isSunday: new Date(date).getUTCDay() === 0 }))
    : [];
  const monthlyView = payTypeFilter === 'BULANAN';
  const visibleRecapColumns = monthlyView
    ? [{ label: 'POT', statuses: ['potongan'], color: dailyIndicators.POT.color }]
    : showDaily
      ? []
      : additionalRecapColumns;
  const visibleOvertimeColumns = monthlyView ? [] : overtimeColumns;
  const showTotalOvertime = !monthlyView && !showDaily;
  const overtimeByDay = new Map<string, AttendanceOvertime[]>();
  const overtimeStatuses = getOvertimeDayStatuses(overtimeEntries);
  const overtimeTotalsByEmployee = new Map<string, Record<OvertimeType, number>>();
  for (const entry of overtimeEntries) {
    const key = attendanceDayKey(entry.employeeId, entry.date);
    const entries = overtimeByDay.get(key) ?? [];
    entries.push(entry);
    overtimeByDay.set(key, entries);
    if (dateSet.has(entry.date)) {
      const totals = overtimeTotalsByEmployee.get(entry.employeeId) ?? { L: 0, LB: 0 };
      totals[entry.type] += entry.minutes;
      overtimeTotalsByEmployee.set(entry.employeeId, totals);
    }
  }
  for (const [key, status] of overtimeStatuses) {
    if (status !== 'H' || corrections[key] === 'POT') continue;
    const [employeeId, date] = JSON.parse(key) as [string, string];
    if (dateSet.has(date)) roster.get(employeeId)?.days.set(date, dailyIndicators.H.status);
  }
  const presentDaysByEmployee = new Map<string, number>();
  for (const [id, employee] of roster) {
    const count = [...employee.days].filter(
      ([date, status]) =>
        status === dailyIndicators.H.status &&
        overtimeStatuses.get(attendanceDayKey(id, date)) !== 'LB'
    ).length;
    if (count) presentDaysByEmployee.set(id, count);
  }

  async function downloadExcel() {
    setExporting(true);
    setExportError('');
    try {
      await exportAttendance(period.name, dates, employees, effectiveCorrections, overtimeStatuses);
    } catch {
      setExportError('Rekap Excel gagal diunduh. Coba lagi.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <AttendanceSummaryCards
        employeeCount={roster.size}
        presentEmployeeCount={presentDaysByEmployee.size}
        recordCount={scanCount}
        recordedDayCount={loggedDates.size}
        duplicateDayCount={duplicateDayCount}
      />

      <section className="card @container mb-5 min-w-0" aria-labelledby="attendance-recap-title">
        <div className="border-b border-default-200">
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 px-4 py-4 sm:px-5">
            <div>
              <h2 id="attendance-recap-title" className="text-base font-semibold text-heading">
                Rekap per Karyawan
              </h2>
              <p className="text-xs text-default-600" aria-live="polite">
                {dates.length > 0 ? employees.length : 0} karyawan · {dates.length} hari
              </p>
            </div>
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Aksi absensi"
            >
              <button
                type="button"
                className="btn btn-sm bg-primary text-white whitespace-nowrap"
                disabled={exporting || dates.length === 0 || employees.length === 0}
                onClick={downloadExcel}
              >
                <LuDownload className="size-4" aria-hidden="true" />
                {exporting ? 'Menyiapkan Excel…' : 'Unduh Excel'}
              </button>
              <button
                ref={holidayButton}
                type="button"
                className="btn btn-sm border border-default-200 whitespace-nowrap"
                aria-haspopup="dialog"
                disabled={!period.startDate || !periodEmployees.length}
                onClick={() => {
                  setHolidayMessage('');
                  setHolidayOpen(true);
                }}
              >
                <LuCalendarDays className="size-4" aria-hidden="true" />
                List Libur
              </button>
              <button
                ref={overtimeButton}
                type="button"
                className="btn btn-sm border border-default-200 whitespace-nowrap"
                aria-haspopup="dialog"
                disabled={!period.startDate || !periodEmployees.length}
                onClick={() => {
                  setOvertimeMessage('');
                  setOvertimeTarget({ date: dates[0] ?? period.startDate });
                }}
              >
                <LuClock className="size-4" aria-hidden="true" />
                Input Lembur
              </button>
            </div>
          </div>
          <div className="grid gap-x-4 gap-y-3 border-t border-default-200 bg-default-50/60 px-4 py-3 @md:grid-cols-2 @5xl:grid-cols-[minmax(13rem,1fr)_minmax(10rem,12rem)_minmax(17rem,20rem)_auto] sm:px-5">
            <label className="min-w-0 space-y-1">
              <span className="block text-xs font-medium text-default-700">Karyawan</span>
              <span className="relative block">
                <LuSearch
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-default-500"
                  aria-hidden="true"
                />
                <input
                  ref={searchInput}
                  type="search"
                  className="form-input form-input-sm h-9 bg-card ps-9"
                  placeholder="Nama atau ID pegawai"
                  value={query}
                  onChange={event => setQuery(event.target.value)}
                />
              </span>
            </label>
            <label className="min-w-0 space-y-1">
              <span className="block text-xs font-medium text-default-700">Jenis pengupahan</span>
              <select
                className="form-select h-9 w-full bg-card py-1.5 text-sm"
                value={payTypeFilter}
                onChange={event => setPayTypeFilter(event.target.value as PayTypeFilter)}
              >
                <option value="ALL">Semua jenis</option>
                {Object.entries(payTypeLabels).map(([type, label]) => (
                  <option key={type} value={type}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <div className="min-w-0 space-y-1" role="group" aria-label="Rentang tanggal">
              <span className="block text-xs font-medium text-default-700">Rentang tanggal</span>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                <input
                  type="date"
                  aria-label="Dari tanggal"
                  className="form-input form-input-sm h-9 min-w-0 bg-card px-2"
                  min={period.startDate}
                  max={to}
                  value={from}
                  onChange={event => setFrom(event.target.value || period.startDate)}
                />
                <span className="text-default-500" aria-hidden="true">
                  –
                </span>
                <input
                  type="date"
                  aria-label="Sampai tanggal"
                  className="form-input form-input-sm h-9 min-w-0 bg-card px-2"
                  min={from}
                  max={period.endDate}
                  value={to}
                  onChange={event => setTo(event.target.value || period.endDate)}
                />
              </div>
            </div>
            <div className="space-y-1">
              <span className="block text-xs font-medium text-default-700">Tampilan</span>
              <div
                className="inline-flex h-9 items-center rounded-lg border border-default-200 bg-default-100 p-0.5"
                role="group"
                aria-label="Tampilan absensi"
              >
                {[
                  { daily: false, label: 'Ringkasan' },
                  { daily: true, label: 'Per tanggal' },
                ].map(({ daily, label }) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={showDaily === daily}
                    className={`h-full cursor-pointer whitespace-nowrap rounded-md px-2.5 text-xs font-medium focus-visible:outline-2 focus-visible:outline-primary ${showDaily === daily ? 'bg-card text-primary shadow-sm' : 'text-default-600 hover:text-heading'}`}
                    onClick={() => setShowDaily(daily)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          {((overtimeMessage && !selection) || holidayMessage || exportError) && (
            <div className="space-y-1 px-4 pb-3 sm:px-5">
              {overtimeMessage && !selection && (
                <p role="status" className="text-sm text-success">
                  {overtimeMessage}
                </p>
              )}
              {holidayMessage && (
                <p role="status" className="text-sm text-success">
                  {holidayMessage}
                </p>
              )}
              {exportError && (
                <p role="alert" className="text-sm text-danger">
                  {exportError}
                </p>
              )}
            </div>
          )}
        </div>
        {showDaily && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-default-200 px-4 py-3 text-xs text-default-700 sm:px-5">
            {dailyIndicatorEntries.map(([code, { label, color }]) => (
              <span key={code} className="inline-flex items-center gap-1.5">
                <span className={`rounded px-1.5 py-0.5 font-semibold ${color}`}>{code}</span>
                {label}
              </span>
            ))}
            <span>– Belum tercatat</span>
            <span className="inline-flex items-center gap-1.5">
              <LuClock className="size-3.5 text-primary" aria-hidden="true" />
              Lembur
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="rounded bg-primary/10 px-1 py-0.5 text-[10px] font-semibold text-primary">
                LB
              </span>
              Lembur Biasa
            </span>
            <span>Shift malam mengikuti tanggal masuk.</span>
            <span className="text-default-500 sm:ms-auto">Klik status untuk mengedit.</span>
          </div>
        )}
        <div
          className="max-h-[65vh] min-w-0 max-w-full overflow-auto"
          role="region"
          aria-label="Tabel rekap absensi"
          tabIndex={0}
        >
          <table
            aria-label="Rekap absensi per karyawan"
            className="min-w-full divide-y divide-default-200 whitespace-nowrap text-sm"
          >
            <thead className="sticky top-0 z-20 bg-default-100 text-default-800">
              <tr>
                <th
                  scope="col"
                  className="sticky start-0 z-10 min-w-32 max-w-48 whitespace-normal border-e border-default-200 bg-default-100 px-3 py-2.5 text-start font-semibold @xl:min-w-44"
                >
                  Nama Karyawan
                </th>
                {visibleDates.map(({ date, isSunday }) => (
                  <th
                    key={date}
                    scope="col"
                    className={`min-w-16 px-2 py-2.5 text-center text-xs font-semibold tabular-nums ${isSunday ? 'bg-warning/20' : ''}`}
                  >
                    {date.slice(8)}/{date.slice(5, 7)}
                    {isSunday && <span className="sr-only">, Minggu</span>}
                  </th>
                ))}
                <th
                  scope="col"
                  className="px-3.5 py-3 font-medium"
                  title="Hadir"
                  aria-label="Hadir"
                >
                  {showDaily || monthlyView ? 'H' : 'Hadir'}
                </th>
                {visibleRecapColumns.map(({ label }) => (
                  <th
                    key={label}
                    scope="col"
                    className="px-3.5 py-3 font-medium"
                    title={monthlyView ? 'Potongan' : undefined}
                    aria-label={monthlyView ? 'Potongan' : undefined}
                  >
                    {label}
                  </th>
                ))}
                {visibleOvertimeColumns.map(type => (
                  <th
                    key={type}
                    scope="col"
                    className="px-3.5 py-3 font-medium"
                    title={overtimeLabels[type]}
                    aria-label={overtimeLabels[type]}
                  >
                    {showDaily ? type : overtimeLabels[type]}
                  </th>
                ))}
                {showTotalOvertime && (
                  <th scope="col" className="px-3.5 py-3 font-medium">
                    Total Lembur
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-default-200 text-default-800">
              {dates.length > 0 &&
                employees.map(([id, employee]) => (
                  <tr key={id} className="group hover:bg-default-50">
                    <th
                      scope="row"
                      className="sticky start-0 z-10 max-w-48 whitespace-normal break-words border-e border-default-200 bg-card px-3 py-2.5 text-start font-medium group-hover:bg-default-50"
                    >
                      {employee.name}
                      {employee.position && (
                        <div className="text-xs font-normal text-default-500">
                          {employee.position}
                        </div>
                      )}
                    </th>
                    {visibleDates.map(({ date, isSunday }) => {
                      const status = employee.days.get(date);
                      const indicator = dailyIndicatorEntries.find(
                        ([, indicator]) => indicator.status === status
                      );
                      const dayKey = attendanceDayKey(id, date);
                      const dayOvertime = overtimeByDay.get(dayKey);
                      const hasOvertime = dayOvertime?.some(entry => entry.type === 'L');
                      const hasRegularOvertime =
                        corrections[dayKey] !== 'POT' && overtimeStatuses.get(dayKey) === 'LB';
                      const hasCorrection = effectiveCorrections[dayKey] !== undefined;
                      const duplicates =
                        hasCorrection || hasRegularOvertime
                          ? undefined
                          : duplicatesByEmployee.get(id)?.get(date);
                      return (
                        <td
                          key={date}
                          className={`px-1 py-1.5 text-center ${isSunday ? 'bg-warning/10' : ''}`}
                        >
                          {id ? (
                            <button
                              type="button"
                              className="inline-flex min-h-8 max-w-20 cursor-pointer items-center gap-1 whitespace-normal break-words rounded px-1 text-xs leading-tight text-default-700 hover:bg-default-100 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
                              aria-haspopup="dialog"
                              title={
                                status === dailyIndicators.I.status
                                  ? permissionNotes[dayKey]
                                  : undefined
                              }
                              aria-label={`Edit absensi ${employee.name} pada ${date}, ${hasRegularOvertime ? overtimeLabels.LB : `${status || 'Belum tercatat'}${hasOvertime ? ', ada lembur' : ''}`}`}
                              onClick={event => {
                                editButton.current = event.currentTarget;
                                setSelection({ employeeId: id, employeeName: employee.name, date });
                              }}
                            >
                              {hasRegularOvertime ? (
                                <span className="inline-block rounded bg-primary/10 px-2 py-0.5 font-semibold text-primary">
                                  LB
                                </span>
                              ) : indicator ? (
                                <span
                                  className={`inline-block rounded px-2 py-0.5 font-semibold ${indicator[1].color}`}
                                >
                                  {indicator[0]}
                                </span>
                              ) : (
                                <span>{status || '–'}</span>
                              )}
                              {hasOvertime && !hasRegularOvertime && (
                                <LuClock
                                  className="size-3.5 shrink-0 text-primary"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          ) : (
                            <span className="text-default-500" aria-label="Belum tercatat">
                              –
                            </span>
                          )}
                          {duplicates?.map(([type, count]) => (
                            <button
                              key={type}
                              type="button"
                              className="mx-auto mb-0.5 block cursor-pointer rounded-full bg-warning/15 px-1.5 py-0.5 text-xs font-semibold text-warning hover:bg-warning/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-warning"
                              aria-haspopup="dialog"
                              aria-label={`Buka ${count} catatan duplikat ${type} untuk ${employee.name} pada ${date}`}
                              onClick={event => {
                                editButton.current = event.currentTarget;
                                setSelection({
                                  employeeId: id,
                                  employeeName: employee.name,
                                  date,
                                  type,
                                });
                              }}
                            >
                              <span className="capitalize">
                                {type} {count}×
                              </span>
                            </button>
                          ))}
                        </td>
                      );
                    })}
                    <td className="px-3.5 py-2.5 text-center tabular-nums">
                      <span
                        className={`inline-block min-w-8 rounded px-1.5 py-0.5 ${presentDaysByEmployee.has(id) ? `font-semibold ${dailyIndicators.H.color}` : 'text-default-500'}`}
                      >
                        {presentDaysByEmployee.get(id) ?? 0}
                      </span>
                    </td>
                    {visibleRecapColumns.map(({ label, statuses, color }) => {
                      const count = [...employee.days.values()].filter(status =>
                        statuses.includes(status.trim().toLowerCase())
                      ).length;
                      return (
                        <td key={label} className="px-3.5 py-2.5 text-center tabular-nums">
                          <span
                            className={`inline-block min-w-8 rounded px-1.5 py-0.5 ${count ? `font-semibold ${color}` : 'text-default-500'}`}
                          >
                            {count}
                          </span>
                        </td>
                      );
                    })}
                    {visibleOvertimeColumns.map(type => {
                      const minutes = overtimeTotalsByEmployee.get(id)?.[type] ?? 0;
                      return (
                        <td
                          key={type}
                          className={`px-3.5 py-2.5 text-center tabular-nums ${minutes ? '' : 'text-default-500'}`}
                        >
                          {minutes ? formatOvertimeDuration(minutes) : '0 jam'}
                        </td>
                      );
                    })}
                    {showTotalOvertime && (
                      <td className="px-3.5 py-2.5 text-center font-semibold tabular-nums">
                        {formatOvertimeDuration(
                          (overtimeTotalsByEmployee.get(id)?.L ?? 0) +
                            (overtimeTotalsByEmployee.get(id)?.LB ?? 0)
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              {(dates.length === 0 || employees.length === 0) && (
                <tr>
                  <td
                    colSpan={
                      visibleDates.length +
                      visibleRecapColumns.length +
                      visibleOvertimeColumns.length +
                      (showTotalOvertime ? 3 : 2)
                    }
                    className="p-5 text-center text-default-500"
                  >
                    {dates.length === 0
                      ? rangeTooLong
                        ? 'Pilih rentang hingga 366 hari.'
                        : 'Belum ada catatan pada rentang tanggal ini.'
                      : 'Karyawan tidak ditemukan.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {!showDaily && (
          <div className="card-footer py-2 text-sm text-default-500">
            <p>Jumlah hari dan durasi lembur per karyawan dalam rentang yang dipilih.</p>
          </div>
        )}
      </section>
      {holidayOpen && (
        <AttendanceHolidayDialog
          period={period}
          employees={periodEmployees}
          holidayByEmployee={holidayByEmployee}
          onSaved={setHolidayMessage}
          onClose={() => {
            setHolidayOpen(false);
            holidayButton.current?.focus();
          }}
        />
      )}
      {selection && (
        <AttendanceDayDialog
          periodId={period.id}
          employeeId={selection.employeeId}
          employeeName={selection.employeeName}
          date={selection.date}
          type={selection.type}
          monthly={getEmployeePayType(assignments, selection.employeeId) === 'BULANAN'}
          correction={corrections[attendanceDayKey(selection.employeeId, selection.date)]}
          permissionNote={permissionNotes[attendanceDayKey(selection.employeeId, selection.date)]}
          scans={scansByEmployee.get(selection.employeeId)?.get(selection.date)}
          scheduledHoliday={isScheduledHoliday(
            selection.date,
            holidayByEmployee.get(selection.employeeId)
          )}
          employeeRecords={records.filter(record => record.employeeId === selection.employeeId)}
          workDates={workDates}
          overtimeMessage={overtimeMessage}
          overtimeEntries={[
            ...(overtimeByDay.get(attendanceDayKey(selection.employeeId, selection.date)) ?? []),
          ].sort((a, b) => a.type.localeCompare(b.type))}
          onInputOvertime={initialType => {
            setOvertimeMessage('');
            setOvertimeTarget({
              date: selection.date,
              employeeId: selection.employeeId,
              initialType,
            });
          }}
          onClose={() => {
            setSelection(null);
            setOvertimeMessage('');
            if (editButton.current?.isConnected) {
              editButton.current.focus();
            } else {
              searchInput.current?.focus();
            }
          }}
        />
      )}
      {overtimeTarget && (
        <AttendanceOvertimeDialog
          period={period}
          initialDate={overtimeTarget.date}
          fixedEmployeeId={overtimeTarget.employeeId}
          initialType={overtimeTarget.initialType}
          employees={periodEmployees}
          entries={overtimeEntries}
          onSaved={setOvertimeMessage}
          onClose={() => {
            setOvertimeTarget(null);
            if (!overtimeTarget.employeeId) overtimeButton.current?.focus();
          }}
        />
      )}
    </>
  );
}
