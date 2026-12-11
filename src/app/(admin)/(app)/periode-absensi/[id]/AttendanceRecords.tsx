'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { LuChevronDown, LuInfo, LuPencil, LuPlus, LuSearch, LuTrash2 } from 'react-icons/lu';
import { addPeriodEmployee, deleteAttendance, saveAttendance } from '../actions';
import AttendanceImport from '../AttendanceImport';
import type { Period } from '../periods';

import {
  fields,
  formatAttendanceType,
  manualEmployeeType,
  type Attendance,
} from './attendanceData';
import AttendanceFields from './AttendanceFields';

type Editor =
  | { mode: 'add' | 'employee' }
  | { mode: 'view' | 'edit' | 'delete'; record: Attendance };
const pageSize = 25;

function displayValue(record: Attendance, key: (typeof fields)[number]['key']) {
  return key === 'attendanceType' ? formatAttendanceType(record[key]) : record[key];
}

export default function AttendanceRecords({
  period,
  records,
}: {
  period: Period;
  records: Attendance[];
}) {
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const addMenu = useRef<HTMLDetailsElement>(null);
  const addTrigger = useRef<HTMLElement>(null);
  const trigger = useRef<HTMLElement>(null);

  useEffect(() => {
    if (editor && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [editor]);

  const search = query.trim().toLowerCase();
  const matches = useMemo(
    () =>
      search
        ? records.filter(
            record =>
              fields.some(({ key }) => record[key].toLowerCase().includes(search)) ||
              formatAttendanceType(record.attendanceType).toLowerCase().includes(search)
          )
        : records,
    [records, search]
  );
  const pageCount = Math.max(1, Math.ceil(matches.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const start = (currentPage - 1) * pageSize;
  const visible = matches.slice(start, start + pageSize);
  const manualEmployee =
    editor?.mode === 'employee' ||
    (editor != null && 'record' in editor && editor.record.attendanceType === manualEmployeeType);

  function openEditor(next: Editor, button: HTMLElement) {
    trigger.current = button;
    setError('');
    setEditor(next);
  }

  function openAddEditor(mode: 'employee' | 'add') {
    if (!addMenu.current || !addTrigger.current) return;
    addMenu.current.open = false;
    openEditor({ mode }, addTrigger.current);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || editor.mode === 'view' || pending) return;
    const form = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      if (editor.mode === 'delete') {
        await deleteAttendance(period.id, editor.record.id);
        if (visible.length === 1) setPage(Math.max(1, currentPage - 1));
      } else if (editor.mode === 'employee') {
        if (!(await addPeriodEmployee(period.id, form))) {
          setError('ID karyawan sudah terdaftar di periode ini.');
          return;
        }
        setQuery(String(form.get('employeeId') ?? ''));
        setPage(1);
      } else {
        await saveAttendance(period.id, editor.mode === 'edit' ? editor.record.id : null, form);
      }
      dialog.current?.close();
    } catch {
      setError('Perubahan gagal disimpan. Periksa data dan coba lagi.');
    } finally {
      setPending(false);
    }
  }

  const title = {
    add: 'Tambah Absensi',
    employee: 'Tambah Karyawan',
    view: 'Detail Absensi',
    edit: 'Edit Absensi',
    delete: 'Hapus Absensi',
  };

  return (
    <div className="card mb-5">
      <div className="card-header flex-wrap gap-3 py-3">
        <div className="relative">
          <LuSearch
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-default-500"
            aria-hidden="true"
          />
          <input
            className="form-input form-input-sm ps-9"
            type="search"
            aria-label="Cari data absensi"
            placeholder="Cari data absensi..."
            value={query}
            onChange={event => {
              setQuery(event.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <AttendanceImport period={period} />
          <details
            ref={addMenu}
            className="group relative"
            onKeyDown={event => {
              if (event.key === 'Escape' && event.currentTarget.open) {
                event.currentTarget.open = false;
                addTrigger.current?.focus();
              }
            }}
          >
            <summary
              ref={addTrigger}
              className="btn btn-sm list-none cursor-pointer gap-2 bg-primary text-white [&::-webkit-details-marker]:hidden"
            >
              <LuPlus className="size-4" aria-hidden="true" />
              Tambah
              <LuChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="absolute end-0 top-full z-20 mt-2 w-44 rounded-lg border border-default-200 bg-card p-1 shadow-lg">
              <button
                type="button"
                className="block w-full rounded px-3 py-2 text-start text-sm hover:bg-default-100"
                onClick={() => openAddEditor('employee')}
              >
                Tambah Karyawan
              </button>
              <button
                type="button"
                className="block w-full rounded px-3 py-2 text-start text-sm hover:bg-default-100"
                onClick={() => openAddEditor('add')}
              >
                Tambah Absensi
              </button>
            </div>
          </details>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-default-200" aria-label="Data absensi periode">
          <thead className="bg-default-150">
            <tr className="whitespace-nowrap text-sm text-default-500">
              {fields.map(field => (
                <th key={field.key} scope="col" className="px-3.5 py-3 text-start">
                  {field.label}
                </th>
              ))}
              <th scope="col" className="px-3.5 py-3 text-end">
                Action
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default-200">
            {visible.map(record => (
              <tr key={record.id} className="text-sm text-default-800">
                {fields.map(({ key }) => (
                  <td key={key} className="whitespace-nowrap px-3.5 py-2.5">
                    {displayValue(record, key) || '—'}
                  </td>
                ))}
                <td className="px-3.5 py-2.5">
                  <div className="flex justify-end gap-2">
                    {(
                      [
                        [
                          'view',
                          'Detail',
                          LuInfo,
                          'bg-primary/20 text-primary hover:bg-primary hover:text-white',
                        ],
                        [
                          'edit',
                          'Edit',
                          LuPencil,
                          'bg-default-200 text-default-700 hover:bg-default-600 hover:text-white',
                        ],
                        [
                          'delete',
                          'Hapus',
                          LuTrash2,
                          'bg-danger/10 text-danger hover:bg-danger hover:text-white',
                        ],
                      ] as const
                    ).map(([mode, label, Icon, color]) => (
                      <button
                        key={mode}
                        type="button"
                        className={`btn size-8 ${color}`}
                        title={label}
                        aria-label={`${label} absensi ${record.employeeName}`}
                        onClick={event => openEditor({ mode, record }, event.currentTarget)}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td
                  colSpan={fields.length + 1}
                  className="p-5 text-center text-sm text-default-500"
                >
                  Data absensi tidak ditemukan.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="card-footer flex-wrap gap-3">
        <p aria-live="polite" className="text-sm text-default-500">
          Menampilkan {visible.length ? start + 1 : 0}–{start + visible.length} dari{' '}
          {matches.length} data
        </p>
        {pageCount > 1 && (
          <nav aria-label="Halaman data absensi" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="btn btn-sm border border-default-200 disabled:opacity-50"
              disabled={currentPage === 1}
              onClick={() => setPage(currentPage - 1)}
            >
              Sebelumnya
            </button>
            <span className="text-sm text-default-600">
              Halaman {currentPage} dari {pageCount}
            </span>
            <button
              type="button"
              className="btn btn-sm border border-default-200 disabled:opacity-50"
              disabled={currentPage === pageCount}
              onClick={() => setPage(currentPage + 1)}
            >
              Berikutnya
            </button>
          </nav>
        )}
      </div>
      {!editor && error && (
        <p role="alert" className="px-5 pb-4 text-sm text-danger">
          {error}
        </p>
      )}
      <dialog
        ref={dialog}
        onCancel={event => {
          if (pending) event.preventDefault();
        }}
        aria-labelledby="attendance-dialog-title"
        className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-lg overflow-y-auto rounded bg-card text-default-800 backdrop:bg-black/50"
        onClose={() => {
          setEditor(null);
          trigger.current?.focus();
        }}
      >
        {editor && (
          <form onSubmit={submit}>
            <h2
              id="attendance-dialog-title"
              className="border-b border-default-200 px-5 py-4 text-base font-semibold"
            >
              {title[editor.mode]}
            </h2>
            <div className="space-y-3 p-5">
              {editor.mode === 'delete' ? (
                <p>
                  {manualEmployee
                    ? `Hapus karyawan manual ${editor.record.employeeName} dari daftar periode?`
                    : `Hapus absensi ${editor.record.employeeName} pada ${editor.record.date}?`}
                </p>
              ) : editor.mode === 'view' ? (
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  {fields.map(({ key, label }) => (
                    <div key={key}>
                      <dt className="text-default-500">{label}</dt>
                      <dd className="break-words">{displayValue(editor.record, key) || '—'}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <>
                  {editor.mode === 'employee' && (
                    <p className="text-sm text-default-600">
                      Karyawan akan muncul di Rekap Absensi. Status hadir bisa diisi per tanggal di
                      rekap.
                    </p>
                  )}
                  {manualEmployee && (
                    <input type="hidden" name="attendanceType" value={manualEmployeeType} />
                  )}
                  <AttendanceFields
                    record={editor.mode === 'edit' ? editor.record : undefined}
                    required={editor.mode === 'add' || manualEmployee}
                    identityOnly={manualEmployee}
                  />
                </>
              )}
              {error && (
                <p role="alert" className="text-sm text-danger">
                  {error}
                </p>
              )}
            </div>
            <div className="flex justify-end gap-2 border-t border-default-200 px-5 py-3">
              <button
                type="button"
                className="btn btn-sm border border-default-200"
                disabled={pending}
                onClick={() => dialog.current?.close()}
              >
                {editor.mode === 'view' ? 'Tutup' : 'Batal'}
              </button>
              {editor.mode !== 'view' && (
                <button
                  type="submit"
                  disabled={pending}
                  className={`btn btn-sm text-white ${editor.mode === 'delete' ? 'bg-danger' : 'bg-primary'}`}
                >
                  {pending ? 'Memproses...' : editor.mode === 'delete' ? 'Hapus' : 'Simpan'}
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
