'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  LuArrowDownUp,
  LuCheck,
  LuChevronDown,
  LuChevronLeft,
  LuChevronRight,
  LuSearch,
  LuX,
} from 'react-icons/lu';
import { payTypeLabels } from '../periode-absensi/payTypes';
import { useDialogBackdropDismiss } from '../periode-absensi/[id]/rekap/useDialogBackdropDismiss';
import {
  attendanceCategories,
  attendanceForDay,
  compareAttendanceRates,
  formatRate,
  type AttendanceReport,
  type ReportEmployee,
} from './attendanceReport';

const pageSize = 12;
const dateLabel = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeZone: 'UTC' });
const sortLabels = {
  name: 'Normal',
  descending: 'Kehadiran tertinggi',
  ascending: 'Kehadiran terendah',
} as const;
type SortOrder = keyof typeof sortLabels;
const sortOptions = Object.keys(sortLabels) as SortOrder[];

function AttendanceSortMenu({
  value,
  onChange,
}: {
  value: SortOrder;
  onChange: (order: SortOrder) => void;
}) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;

    menu.current?.querySelector<HTMLButtonElement>('[aria-checked="true"]')?.focus();
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !container.current?.contains(event.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [open]);

  function closeMenu() {
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      ref={container}
      className="relative w-full sm:w-55"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={`Urutkan rekap kehadiran, ${sortLabels[value]}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className="flex h-9.25 w-full cursor-pointer items-center gap-2 rounded border border-default-200 bg-card px-3 text-start text-sm text-default-800 hover:border-default-300 focus-visible:outline-2 focus-visible:outline-primary aria-expanded:border-primary/60"
        onClick={() => setOpen(previous => !previous)}
        onKeyDown={event => {
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <LuArrowDownUp className="size-4 shrink-0 text-default-500" aria-hidden="true" />
        <span className="flex-1">{sortLabels[value]}</span>
        <LuChevronDown
          className={`size-4 shrink-0 text-default-500 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="Urutkan rekap kehadiran"
          className="absolute inset-x-0 top-full z-20 mt-1.5 rounded-lg border border-default-200 bg-card p-1 shadow-lg"
          onKeyDown={event => {
            if (event.key === 'Escape' || event.key === 'Tab') {
              if (event.key === 'Escape') event.preventDefault();
              closeMenu();
              return;
            }

            const options = Array.from(event.currentTarget.querySelectorAll('button'));
            const focused = options.findIndex(option => option === document.activeElement);
            let next: number;
            switch (event.key) {
              case 'ArrowDown':
                next = (focused + 1) % options.length;
                break;
              case 'ArrowUp':
                next = (focused - 1 + options.length) % options.length;
                break;
              case 'Home':
                next = 0;
                break;
              case 'End':
                next = options.length - 1;
                break;
              default:
                return;
            }
            event.preventDefault();
            options[next]?.focus();
          }}
        >
          {sortOptions.map(order => (
            <button
              key={order}
              type="button"
              role="menuitemradio"
              aria-checked={value === order}
              tabIndex={-1}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-start text-sm text-default-800 hover:bg-default-100 focus-visible:bg-default-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary aria-checked:bg-primary/10 aria-checked:font-semibold aria-checked:text-primary"
              onClick={() => {
                if (order !== value) onChange(order);
                closeMenu();
              }}
            >
              {sortLabels[order]}
              {value === order && <LuCheck className="size-4 shrink-0" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function EmployeeDetail({
  employee,
  dates,
  onClose,
}: {
  employee: ReportEmployee;
  dates: string[];
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useDialogBackdropDismiss(false);

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="fixed inset-0 m-auto max-h-[85vh] w-[min(35rem,calc(100%-2rem))] overflow-auto rounded-xl border border-default-200 bg-card text-default-800 shadow-xl backdrop:bg-black/45"
      aria-labelledby="dashboard-employee-heading"
      onClose={onClose}
      {...backdrop}
    >
      <header className="sticky top-0 flex items-start justify-between gap-3 border-b border-default-200 bg-card p-4">
        <div className="min-w-0">
          <h2
            id="dashboard-employee-heading"
            className="wrap-break-word text-lg font-semibold text-default-950"
          >
            {employee.name}
          </h2>
          <p className="mt-1 text-sm text-default-600">
            {[employee.id, employee.department, payTypeLabels[employee.payType]]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <form method="dialog">
          <button
            type="submit"
            className="btn btn-icon size-8 hover:bg-default-150"
            aria-label="Tutup detail"
          >
            <LuX className="size-4" aria-hidden="true" />
          </button>
        </form>
      </header>
      <table className="w-full divide-y divide-default-200 text-sm">
        <thead className="bg-default-100/70 text-default-700">
          <tr>
            <th scope="col" className="px-4 py-2 text-start">
              Tanggal
            </th>
            <th scope="col" className="px-4 py-2 text-start">
              Status Kehadiran
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-default-200">
          {dates.map(date => {
            const { category, label } = attendanceForDay(employee, date);
            const style = attendanceCategories.find(status => status.id === category);
            return (
              <tr key={date}>
                <th scope="row" className="px-4 py-2 text-start font-medium">
                  {dateLabel.format(new Date(date))}
                </th>
                <td className="px-4 py-2">
                  <span
                    className={`inline-block rounded px-2 py-1 text-xs font-medium ${style?.background ?? 'bg-default-150'} ${style?.textColor ?? 'text-default-700'}`}
                  >
                    {label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </dialog>
  );
}

export default function EmployeeAttendanceTable({
  rows,
  dates,
}: {
  rows: AttendanceReport['rows'];
  dates: string[];
}) {
  const [query, setQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('name');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReportEmployee>();
  const search = query.trim().toLocaleLowerCase('id-ID');
  const matching = useMemo(() => {
    const result = rows.filter(({ employee }) =>
      `${employee.name} ${employee.id}`.toLocaleLowerCase('id-ID').includes(search)
    );
    if (sortOrder !== 'name') result.sort((a, b) => compareAttendanceRates(a, b, sortOrder));
    return result;
  }, [rows, search, sortOrder]);
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visibleRows = matching.slice(start, start + pageSize);
  const columns = attendanceCategories.filter(
    ({ id }) => id !== 'other' || rows.some(({ counts }) => counts.other > 0)
  );

  return (
    <section
      className="min-w-0 rounded-xl border border-default-200 bg-card shadow-sm"
      aria-labelledby="dashboard-employees"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-5">
        <div>
          <h2 id="dashboard-employees" className="text-lg font-bold text-default-950">
            Rekap Kehadiran per Karyawan
          </h2>
          <p className="mt-1.5 text-sm text-default-600">
            Klik nama karyawan untuk melihat status kehadiran per tanggal.
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <label className="relative w-full sm:w-68">
            <LuSearch
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-default-500"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari nama atau ID karyawan"
              className="form-input ps-9"
              placeholder="Cari nama atau ID karyawan…"
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <AttendanceSortMenu
            value={sortOrder}
            onChange={order => {
              setSortOrder(order);
              setPage(1);
            }}
          />
        </div>
      </header>

      <div
        className="overflow-x-auto"
        style={{ contain: 'inline-size paint' }}
        tabIndex={0}
        role="region"
        aria-label="Tabel rekap kehadiran per karyawan"
      >
        <table className="min-w-full text-sm">
          <thead className="border-y border-default-200 bg-default-100/75 text-xs text-default-800">
            <tr>
              <th scope="col" className="px-3 py-3 text-center">
                No
              </th>
              <th
                scope="col"
                aria-sort={sortOrder === 'name' ? 'ascending' : undefined}
                className="min-w-38 px-3 py-3 text-start"
              >
                Nama Karyawan
              </th>
              <th scope="col" className="px-3 py-3 text-start">
                Departemen
              </th>
              <th scope="col" className="px-3 py-3 text-center whitespace-nowrap">
                Hari Kerja
              </th>
              {columns.map(({ id, label, shortLabel }) => (
                <th
                  key={id}
                  scope="col"
                  aria-sort={id === 'present' && sortOrder !== 'name' ? sortOrder : undefined}
                  className="px-2.5 py-3 text-center"
                  title={label}
                >
                  {shortLabel}
                </th>
              ))}
              <th scope="col" className="min-w-30 px-3 py-3 text-start">
                Distribusi Kehadiran
              </th>
              <th scope="col" className="px-3 py-3">
                <span className="sr-only">Detail</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default-200 text-default-800">
            {visibleRows.map(({ employee, counts, workDays }, index) => (
              <tr key={employee.id} className="hover:bg-default-50">
                <td className="px-3 py-2.5 text-center text-xs tabular-nums">
                  {start + index + 1}
                </td>
                <th scope="row" className="px-3 py-2.5 text-start font-medium">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    className="cursor-pointer text-start font-semibold text-default-950 hover:text-primary hover:underline"
                    onClick={() => setSelected(employee)}
                  >
                    {employee.name}
                  </button>
                  {employee.position && (
                    <div className="mt-1 text-xs font-normal text-default-600">
                      {employee.position}
                    </div>
                  )}
                </th>
                <td className="px-3 py-2.5">{employee.department || '—'}</td>
                <td className="px-3 py-2.5 text-center tabular-nums">{workDays}</td>
                {columns.map(({ id, background, textColor }) => (
                  <td
                    key={id}
                    className={`px-2.5 py-2.5 text-center tabular-nums ${background} ${textColor}`}
                  >
                    <strong className="block text-sm">{counts[id]}</strong>
                    <span className="mt-0.5 block text-xs whitespace-nowrap">
                      ({formatRate(counts[id], workDays)})
                    </span>
                  </td>
                ))}
                <td className="px-3 py-2.5">
                  <div
                    className="flex h-2 w-full min-w-23 gap-px overflow-hidden rounded-full bg-default-200"
                    aria-hidden="true"
                  >
                    {columns.map(
                      ({ id, color }) =>
                        counts[id] > 0 && (
                          <span
                            key={id}
                            className="h-full"
                            style={{ backgroundColor: color, flexGrow: counts[id] }}
                          />
                        )
                    )}
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <button
                    type="button"
                    className="btn btn-icon size-8 rounded-lg border border-default-200 hover:border-primary/45 hover:text-primary"
                    aria-label={`Lihat detail ${employee.name}`}
                    aria-haspopup="dialog"
                    onClick={() => setSelected(employee)}
                  >
                    <LuChevronRight className="size-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {!visibleRows.length && (
              <tr>
                <td colSpan={columns.length + 6} className="px-4 py-8 text-center text-default-600">
                  Tidak ada karyawan yang cocok.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-default-200 px-4 py-3 text-xs text-default-600 sm:px-5">
          <p>
            {start + 1}–{start + visibleRows.length} dari {matching.length} karyawan
          </p>
          <nav aria-label="Halaman rekap karyawan" className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-icon size-8 border border-default-200 hover:text-primary"
              aria-label="Halaman sebelumnya"
              disabled={currentPage <= 1}
              onClick={() => setPage(currentPage - 1)}
            >
              <LuChevronLeft className="size-4" aria-hidden="true" />
            </button>
            <span>
              {currentPage} / {pageCount}
            </span>
            <button
              type="button"
              className="btn btn-icon size-8 border border-default-200 hover:text-primary"
              aria-label="Halaman berikutnya"
              disabled={currentPage >= pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              <LuChevronRight className="size-4" aria-hidden="true" />
            </button>
          </nav>
        </footer>
      )}

      {selected && (
        <EmployeeDetail employee={selected} dates={dates} onClose={() => setSelected(undefined)} />
      )}
    </section>
  );
}
