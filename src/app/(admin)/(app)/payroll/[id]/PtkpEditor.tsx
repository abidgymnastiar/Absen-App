'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LuCheck, LuChevronDown, LuClipboardList, LuPencil, LuSearch, LuX } from 'react-icons/lu';
import { isPtkpStatus, ptkpStatuses, type PtkpStatus } from '../pph21';

type Employee = { employeeId: string; name: string; ptkp: PtkpStatus | null };

export default function PtkpEditor({
  periodId,
  hasDraft,
  employees,
  pending,
  onSave,
}: {
  periodId: string;
  hasDraft: boolean;
  employees: Employee[];
  pending: boolean;
  onSave: (changes: { employeeId: string; ptkp: PtkpStatus | null }[]) => Promise<void>;
}) {
  const openFromLink = useSearchParams().get('ptkp') === 'atur';
  const missingCount = employees.filter(employee => employee.ptkp === null).length;
  const dialog = useRef<HTMLDialogElement>(null);
  const editorButton = useRef<HTMLButtonElement>(null);
  const employeeList = useRef<HTMLDivElement>(null);
  const [changes, setChanges] = useState(() => new Map<string, PtkpStatus | null>());
  const [search, setSearch] = useState('');
  const [missingOnly, setMissingOnly] = useState(missingCount > 0);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const filledCount = employees.length - missingCount;
  const query = search.trim().toLowerCase();
  const visibleEmployees = employees.filter(
    ({ name, employeeId, ptkp }) =>
      (!missingOnly || ptkp === null) && `${name} ${employeeId}`.toLowerCase().includes(query)
  );

  useEffect(() => {
    const editor = dialog.current;
    if (!openFromLink || !hasDraft || !editor || editor.open) return;

    editor.showModal();
    const url = new URL(window.location.href);
    url.searchParams.delete('ptkp');
    window.history.replaceState(null, '', url);
  }, [hasDraft, openFromLink]);

  function open() {
    setChanges(new Map());
    setSearch('');
    setMissingOnly(missingCount > 0);
    setError('');
    setSaved(false);
    dialog.current?.showModal();
    if (employeeList.current) employeeList.current.scrollTop = 0;
  }

  function changeStatus(employee: Employee, value: string) {
    const ptkp = isPtkpStatus(value) ? value : null;
    setChanges(previous => {
      const next = new Map(previous);
      if (ptkp === employee.ptkp) next.delete(employee.employeeId);
      else next.set(employee.employeeId, ptkp);
      return next;
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !changes.size) return;
    setError('');
    try {
      await onSave([...changes].map(([employeeId, ptkp]) => ({ employeeId, ptkp })));
      dialog.current?.close();
      setSaved(true);
    } catch {
      setError('PTKP gagal disimpan. Muat ulang halaman jika draf telah berubah.');
    }
  }

  return (
    <section id="ptkp" aria-labelledby="payroll-ptkp-heading" className="card mb-5 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-4 sm:px-6">
        <div>
          <h2 id="payroll-ptkp-heading" className="font-semibold text-heading">
            Status PTKP
          </h2>
          <p className="text-sm text-default-600">
            {!hasDraft
              ? 'Simpan draf gaji untuk mengisi PTKP.'
              : missingCount > 0
                ? `${missingCount} dari ${employees.length} pegawai belum diisi.`
                : `PTKP ${employees.length} pegawai sudah diisi.`}
          </p>
          {saved && (
            <p role="status" className="text-sm text-success">
              PTKP tersimpan.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasDraft && (
            <Link
              href={{ pathname: '/pengajuan-gaji', query: { periode: periodId } }}
              className="btn min-h-10 rounded-lg border border-default-200 px-3"
            >
              Lihat Pengajuan Gaji
            </Link>
          )}
          <button
            ref={editorButton}
            type="button"
            aria-haspopup="dialog"
            className="btn min-h-10 gap-2 rounded-lg bg-primary px-3 text-white"
            disabled={!hasDraft || pending}
            onClick={open}
          >
            <LuPencil className="size-4" aria-hidden="true" />
            Atur PTKP
          </button>
        </div>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="ptkp-editor-title"
        className="fixed inset-0 m-auto h-[min(44rem,calc(100dvh_-_1.5rem))] max-h-none w-[calc(100%_-_1.5rem)] max-w-2xl overflow-hidden rounded-2xl border border-default-200 bg-card text-default-800 shadow-2xl backdrop:bg-black/45 backdrop:backdrop-blur-[2px] sm:h-[min(44rem,88dvh)]"
        onCancel={event => {
          if (pending) event.preventDefault();
        }}
        onClose={() => editorButton.current?.focus({ preventScroll: true })}
      >
        <form className="grid h-full grid-rows-[auto_minmax(0,1fr)_auto]" onSubmit={submit}>
          <div>
            <header className="border-b border-default-200 bg-linear-to-br from-primary/12 via-primary/5 to-card px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
                    <LuClipboardList className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h2
                      id="ptkp-editor-title"
                      className="text-lg font-semibold text-heading sm:text-xl"
                    >
                      Atur Status PTKP
                    </h2>
                    <p className="text-sm text-default-600">
                      <span className="font-semibold tabular-nums text-heading">{filledCount}</span>{' '}
                      dari {employees.length} pegawai sudah diisi
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Tutup pengaturan PTKP"
                  className="btn size-9 shrink-0 rounded-full text-default-600 hover:bg-default-200/70 hover:text-heading"
                  disabled={pending}
                  onClick={() => dialog.current?.close()}
                >
                  <LuX className="size-4" aria-hidden="true" />
                </button>
              </div>
              <progress
                aria-label="Progres pengisian PTKP"
                value={filledCount}
                max={employees.length || 1}
                className="mt-3 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-primary/10 [&::-moz-progress-bar]:rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-primary/10 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
              />
            </header>
            <div className="grid items-center gap-2.5 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6">
              <div className="relative">
                <LuSearch
                  aria-hidden="true"
                  className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-default-500"
                />
                <input
                  type="search"
                  aria-label="Cari nama atau ID pegawai"
                  placeholder="Cari nama atau ID pegawai"
                  className="h-10 w-full rounded-lg border border-default-200 bg-card ps-9 pe-3 text-sm text-heading placeholder:text-default-500 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 focus-visible:outline-none"
                  value={search}
                  onChange={event => {
                    setSearch(event.target.value);
                    if (employeeList.current) employeeList.current.scrollTop = 0;
                  }}
                  onKeyDown={event => {
                    if (event.key === 'Enter') event.preventDefault();
                  }}
                />
              </div>
              <div
                role="group"
                aria-label="Filter status PTKP"
                className="flex w-fit items-center gap-1 rounded-lg bg-default-100 p-1"
              >
                {[
                  { missing: false, label: 'Semua', count: employees.length },
                  { missing: true, label: 'Belum diisi', count: missingCount },
                ].map(filter => (
                  <button
                    key={filter.label}
                    type="button"
                    aria-pressed={missingOnly === filter.missing}
                    className="btn min-h-8 gap-1.5 rounded-md px-2 text-sm whitespace-nowrap text-default-600 hover:text-heading aria-pressed:bg-card aria-pressed:text-heading aria-pressed:shadow-xs"
                    onClick={() => {
                      setMissingOnly(filter.missing);
                      if (employeeList.current) employeeList.current.scrollTop = 0;
                    }}
                  >
                    {filter.label}
                    <span className="rounded-md bg-primary/10 px-1.5 py-0.5 text-xs tabular-nums text-default-800">
                      {filter.count}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div
              aria-hidden="true"
              className="grid grid-cols-[minmax(0,1fr)_7.5rem] gap-3 border-y border-default-200 bg-default-100/75 px-4 py-2 text-xs font-semibold text-default-600 sm:grid-cols-[minmax(0,1fr)_10rem] sm:px-6"
            >
              <span>Pegawai</span>
              <span>Status PTKP</span>
            </div>
          </div>
          <div
            ref={employeeList}
            role="region"
            aria-label="Daftar status PTKP pegawai"
            tabIndex={0}
            className="min-h-0 overflow-y-auto overscroll-y-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
          >
            <ul className="divide-y divide-default-200">
              {visibleEmployees.map(employee => {
                const { employeeId, name, ptkp } = employee;
                const changed = changes.has(employeeId);
                const value = (changed ? changes.get(employeeId) : ptkp) ?? '';

                return (
                  <li
                    key={employeeId}
                    className={changed ? 'bg-primary/5' : 'hover:bg-default-100/50'}
                  >
                    <label className="grid grid-cols-[minmax(0,1fr)_7.5rem] items-center gap-3 px-4 py-2.5 sm:grid-cols-[minmax(0,1fr)_10rem] sm:px-6">
                      <span className="min-w-0 wrap-anywhere text-sm font-medium text-heading">
                        {name || employeeId}
                        {name && (
                          <span className="mt-0.5 block text-xs font-normal tabular-nums text-default-600">
                            {employeeId}
                          </span>
                        )}
                      </span>
                      <span className="relative">
                        <select
                          aria-label={`Status PTKP ${name} (${employeeId})`}
                          className={`h-10 w-full appearance-none rounded-lg border bg-none ps-3 pe-7 text-sm outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-70 ${value ? 'border-primary/30 bg-primary/10 font-medium text-heading' : 'border-default-200 bg-card text-default-600'}`}
                          value={value}
                          disabled={pending}
                          onChange={event => changeStatus(employee, event.target.value)}
                        >
                          <option value="">Belum diisi</option>
                          {ptkpStatuses.map(status => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                        <LuChevronDown
                          aria-hidden="true"
                          className="pointer-events-none absolute end-2 top-1/2 size-4 -translate-y-1/2 text-default-600"
                        />
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
            {!visibleEmployees.length && (
              <div className="grid justify-items-center gap-2 px-4 py-10 text-center">
                <span className="grid size-10 place-items-center rounded-xl bg-default-100 text-default-600">
                  <LuSearch className="size-5" aria-hidden="true" />
                </span>
                <p className="text-sm font-medium text-heading">
                  {missingOnly && missingCount === 0
                    ? 'Semua status PTKP sudah diisi.'
                    : 'Pegawai tidak ditemukan.'}
                </p>
              </div>
            )}
          </div>
          <footer className="space-y-2 border-t border-default-200 bg-card px-4 py-3 sm:px-6">
            {error && (
              <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
            <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
              <p aria-live="polite" className="me-auto text-xs tabular-nums text-default-600">
                {changes.size > 0 && `${changes.size} perubahan belum disimpan`}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn min-h-10 rounded-lg border border-default-200 px-3 hover:bg-default-100"
                  disabled={pending}
                  onClick={() => dialog.current?.close()}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn min-h-10 gap-1.5 rounded-lg bg-primary px-3 text-white hover:bg-primary/90"
                  disabled={pending || !changes.size}
                >
                  <LuCheck className="size-4" aria-hidden="true" />
                  {pending ? 'Menyimpan…' : 'Simpan PTKP'}
                </button>
              </div>
            </div>
          </footer>
        </form>
      </dialog>
    </section>
  );
}
