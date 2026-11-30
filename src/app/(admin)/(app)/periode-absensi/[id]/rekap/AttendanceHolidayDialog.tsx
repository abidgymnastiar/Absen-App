import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuSearch } from 'react-icons/lu';
import { saveAttendanceHolidays } from '../../actions';
import type { Period } from '../../periods';
import { importAttendanceHolidays, weekdays } from './importAttendanceHolidays';
import { useDialogBackdropDismiss } from './useDialogBackdropDismiss';

export default function AttendanceHolidayDialog({
  period,
  employees,
  holidayByEmployee,
  onClose,
  onSaved,
}: {
  period: Period;
  employees: [string, { name: string; position: string }][];
  holidayByEmployee: ReadonlyMap<string, number>;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [changes, setChanges] = useState(new Map<string, number | null>());
  const [search, setSearch] = useState('');
  const [pending, setPending] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{ count: number; issues: string[] }>();
  const [error, setError] = useState('');
  const busy = pending || importing;
  const backdropDismiss = useDialogBackdropDismiss(busy);
  const selected = [...changes].map(([employeeId, weekday]) => ({ employeeId, weekday }));
  const query = search.trim().toLowerCase();
  const visibleEmployees = employees.filter(([id, employee]) =>
    `${employee.name} ${id}`.toLowerCase().includes(query)
  );

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function importFile(file: File) {
    setImporting(true);
    setImportResult(undefined);
    setError('');
    try {
      const { schedules, issues } = await importAttendanceHolidays(file, employees);
      setChanges(current => {
        const next = new Map(current);
        for (const [id, weekday] of schedules) {
          if (weekday === holidayByEmployee.get(id)) next.delete(id);
          else next.set(id, weekday);
        }
        return next;
      });
      setSearch('');
      setImportResult({ count: schedules.size, issues });
    } catch (error) {
      setError(error instanceof Error ? error.message : 'File Excel gagal dibaca.');
    } finally {
      setImporting(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !selected.length) return;
    setPending(true);
    setError('');
    try {
      await saveAttendanceHolidays(period.id, selected);
      onSaved(`Jadwal libur diperbarui untuk ${selected.length} karyawan.`);
      dialog.current?.close();
    } catch {
      setError('Jadwal gagal disimpan. Coba lagi.');
      setPending(false);
    }
  }

  return (
    <dialog
      {...backdropDismiss}
      ref={dialog}
      aria-labelledby="attendance-holiday-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-2xl overflow-y-auto rounded-lg bg-card text-default-800 backdrop:bg-black/50"
      onClose={onClose}
      onCancel={event => {
        if (busy) event.preventDefault();
      }}
    >
      <form onSubmit={submit}>
        <h2
          id="attendance-holiday-title"
          className="border-b border-default-200 px-5 py-4 font-semibold"
        >
          List Libur
        </h2>
        <div className="space-y-3 p-5">
          <p className="text-sm text-default-600">
            Hari yang dipilih berlaku setiap minggu dalam periode ini.
          </p>
          <label className="block space-y-1 text-sm">
            <span className="block font-medium">Impor jadwal libur dari Excel</span>
            <input
              type="file"
              accept=".xlsx,.xls"
              className="form-input form-input-sm"
              disabled={busy}
              onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void importFile(file);
              }}
            />
          </label>
          {importing && (
            <p role="status" className="text-sm">
              Membaca file Excel…
            </p>
          )}
          {importResult && (
            <div className="space-y-1 text-sm">
              <p role="status">
                {importResult.count
                  ? `Jadwal Excel diterapkan di form untuk ${importResult.count} karyawan. Periksa sebelum menyimpan.`
                  : 'Tidak ada jadwal dari Excel yang dapat diterapkan.'}
              </p>
              {importResult.issues.length > 0 && (
                <details>
                  <summary className="cursor-pointer">
                    Masalah impor ({importResult.issues.length})
                  </summary>
                  <ul className="max-h-32 list-disc overflow-auto ps-5">
                    {importResult.issues.map(issue => (
                      <li key={issue}>{issue}</li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
          <div className="relative">
            <LuSearch
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-default-500"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Cari nama atau ID pegawai"
              placeholder="Cari nama atau ID pegawai"
              className="form-input form-input-sm ps-9"
              value={search}
              onChange={event => setSearch(event.target.value)}
              onKeyDown={event => {
                if (event.key === 'Enter') event.preventDefault();
              }}
            />
          </div>
          <div className="max-h-[55vh] divide-y divide-default-200 overflow-auto rounded border border-default-200">
            <div className="sticky top-0 z-10 grid grid-cols-[minmax(0,1fr)_8rem] gap-2 bg-default-100 px-3 py-2 text-xs font-semibold text-default-700 sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-4">
              <span>Karyawan</span>
              <span>Hari libur</span>
            </div>
            {visibleEmployees.map(([id, employee]) => {
              const name = employee.name || id;
              const previous = holidayByEmployee.get(id) ?? null;
              const weekday = changes.has(id) ? changes.get(id) : previous;
              return (
                <label
                  key={id}
                  className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-2 px-3 py-2.5 text-sm sm:grid-cols-[minmax(0,1fr)_10rem] sm:gap-4"
                >
                  <span className="min-w-0 break-words">
                    <span className="block font-medium">{name}</span>
                    {employee.position && (
                      <span className="block text-xs text-default-500">{employee.position}</span>
                    )}
                  </span>
                  <select
                    aria-label={`Hari libur untuk ${name}`}
                    className="form-input form-input-sm min-w-0 w-full"
                    value={weekday ?? ''}
                    disabled={busy}
                    onChange={event => {
                      const value = event.target.value;
                      const nextWeekday = value === '' ? null : Number(value);
                      setChanges(current => {
                        const next = new Map(current);
                        if (nextWeekday === previous) next.delete(id);
                        else next.set(id, nextWeekday);
                        return next;
                      });
                    }}
                  >
                    <option value="">Tanpa jadwal</option>
                    {[1, 2, 3, 4, 5, 6, 0].map(day => (
                      <option key={day} value={day}>
                        {weekdays[day]}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
            {visibleEmployees.length === 0 && (
              <p role="status" className="px-3 py-4 text-sm text-default-600">
                Pegawai tidak ditemukan.
              </p>
            )}
          </div>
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
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Batal
          </button>
          <button
            type="submit"
            className="btn btn-sm bg-primary text-white"
            disabled={busy || !selected.length}
          >
            {pending
              ? 'Menyimpan…'
              : selected.length
                ? `Simpan libur (${selected.length})`
                : 'Simpan libur'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
