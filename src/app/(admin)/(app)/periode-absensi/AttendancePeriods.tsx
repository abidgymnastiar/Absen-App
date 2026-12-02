'use client';

import { useRef, useState, type FormEvent } from 'react';
import {
  LuCalendarDays,
  LuCalendarClock,
  LuFileChartColumn,
  LuPencil,
  LuTrash2,
} from 'react-icons/lu';

import AttendanceImport from './AttendanceImport';
import PeriodPicker from './PeriodPicker';
import { deletePeriod, renamePeriod } from './actions';
import type { Period } from './periods';

const statusColors = {
  Aktif: 'bg-success/15 text-success',
  Dijadwalkan: 'bg-warning/15 text-warning',
  Ditutup: 'bg-default-200 text-default-600',
  Kosong: 'bg-default-200 text-default-600',
};

const summaries = [
  {
    label: 'Total Periode',
    status: null,
    icon: LuFileChartColumn,
    color: 'text-info bg-info/10',
  },
  {
    label: 'Aktif',
    status: 'Aktif',
    icon: LuCalendarDays,
    color: 'text-success bg-success/10',
  },
  {
    label: 'Dijadwalkan',
    status: 'Dijadwalkan',
    icon: LuCalendarClock,
    color: 'text-warning bg-warning/10',
  },
];

export default function AttendancePeriods({
  periods,
  current,
}: {
  periods: Period[];
  current?: Period;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [selected, setSelected] = useState<{ period: Period; mode: 'edit' | 'delete' } | null>(
    null
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  function openPeriodAction(period: Period, mode: 'edit' | 'delete') {
    setError('');
    setSelected({ period, mode });
    if (nameInput.current) nameInput.current.value = period.name;
    dialog.current?.showModal();
  }

  async function submitPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || pending) return;
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError('');
    try {
      if (selected.mode === 'edit') {
        const name = String(data.get('name') ?? '').trim();
        if (!name) {
          setError('Masukkan nama periode.');
          return;
        }
        await renamePeriod(selected.period.id, name);
      } else {
        await deletePeriod(selected.period.id);
      }
      dialog.current?.close();
    } catch {
      setError(
        selected.mode === 'delete'
          ? 'Periode gagal dihapus. Coba lagi.'
          : 'Perubahan periode gagal disimpan. Coba lagi.'
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-5 mb-5 md:grid-cols-2 lg:grid-cols-3">
        {summaries.map(({ label, status, icon: Icon, color }) => (
          <div key={label} className="card">
            <div className="card-body">
              <div className="flex items-center gap-3">
                <div className={`btn ${color} size-12 flex items-center justify-center`}>
                  <Icon size={24} aria-hidden="true" />
                </div>
                <div>
                  <p className="mb-1 text-base text-heading font-semibold">
                    {status
                      ? periods.filter(period => period.status === status).length
                      : periods.length}
                  </p>
                  <p className="text-default-500">{label}</p>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      <section className="card mb-5" aria-labelledby="current-attendance-period">
        <div className="flex flex-col gap-4 rounded-t-xl border-b border-default-200 bg-linear-to-r from-primary/10 to-card px-4 py-5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <LuCalendarDays className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="current-attendance-period"
                className="break-words text-lg font-semibold text-heading"
              >
                {current?.name ?? 'Belum ada periode'}
              </h2>
              {current && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-default-600">
                  {current.startDate && (
                    <span>
                      {current.start} – {current.end}
                    </span>
                  )}
                  {current.status !== 'Ditutup' && (
                    <span
                      className={`rounded px-2 py-0.5 text-xs font-medium ${statusColors[current.status]}`}
                    >
                      {current.status}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {current && (
              <PeriodPicker periods={periods} current={current} pathname="/periode-absensi" />
            )}
            <AttendanceImport />
          </div>
        </div>
        {current && (
          <div className="px-4 py-3 sm:px-6">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm gap-2 border border-default-200 text-default-700"
                onClick={() => openPeriodAction(current, 'edit')}
              >
                <LuPencil className="size-4" aria-hidden="true" />
                Ubah Nama
              </button>
              <button
                type="button"
                className="btn btn-sm gap-2 bg-danger/10 text-danger"
                onClick={() => openPeriodAction(current, 'delete')}
              >
                <LuTrash2 className="size-4" aria-hidden="true" />
                Hapus Periode
              </button>
            </div>
          </div>
        )}
      </section>
      <dialog
        ref={dialog}
        aria-labelledby="period-action-title"
        className="fixed inset-0 m-auto w-11/12 max-w-md rounded-xl border border-default-200 bg-card p-5 text-default-900 backdrop:bg-black/50"
        onCancel={event => {
          if (pending) event.preventDefault();
        }}
      >
        <form onSubmit={submitPeriod} className="space-y-4">
          <h2 id="period-action-title" className="text-lg font-semibold">
            {selected?.mode === 'delete' ? 'Hapus Periode' : 'Edit Periode'}
          </h2>
          <label className="space-y-2" hidden={selected?.mode === 'delete'}>
            <span>Nama Periode / Kelompok</span>
            <input
              ref={nameInput}
              name="name"
              maxLength={150}
              required={selected?.mode === 'edit'}
              disabled={selected?.mode === 'delete'}
              className="form-input w-full"
            />
          </label>
          {selected?.mode === 'delete' && (
            <p>
              Hapus periode <strong>{selected.period.name}</strong> beserta semua catatan scan,
              koreksi absensi, jadwal libur, data lembur, dan draf payrollnya?
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-sm border border-default-200"
              disabled={pending}
              onClick={() => dialog.current?.close()}
            >
              Batal
            </button>
            <button
              type="submit"
              className={`btn btn-sm text-white ${selected?.mode === 'delete' ? 'bg-danger' : 'bg-primary'}`}
              disabled={pending}
            >
              {pending ? 'Memproses...' : selected?.mode === 'delete' ? 'Hapus' : 'Simpan'}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
