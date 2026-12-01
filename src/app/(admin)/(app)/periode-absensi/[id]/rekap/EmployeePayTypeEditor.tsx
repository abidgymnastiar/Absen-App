'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { saveEmployeePayTypes } from '../../actions';
import PayTypeFilters from '../../PayTypeFilters';
import {
  getEmployeePayType,
  payTypeLabels,
  type EmployeePayTypes,
  type PayTypeFilter,
} from '../../payTypes';

export default function EmployeePayTypeEditor({
  periodId,
  employees,
  assignments,
}: {
  periodId: string;
  employees: { id: string; name: string; department: string }[];
  assignments: EmployeePayTypes;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PayTypeFilter>('ALL');
  const [selected, setSelected] = useState<string[]>([]);
  const [payType, setPayType] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [pending, startTransition] = useTransition();
  const counts = { ALL: employees.length, HARIAN: 0, BULANAN: 0, UNASSIGNED: 0 };
  for (const { id } of employees) counts[getEmployeePayType(assignments, id) ?? 'UNASSIGNED']++;
  const visible = employees.filter(
    ({ id, name, department }) =>
      (filter === 'ALL' || (getEmployeePayType(assignments, id) ?? 'UNASSIGNED') === filter) &&
      `${id} ${name} ${department}`.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <section id="jenis-pengupahan" className="card mb-5 min-w-0" aria-labelledby="pay-type-heading">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-default-200 px-4 py-4 sm:px-5">
        <div>
          <h2 id="pay-type-heading" className="font-semibold text-heading">
            Atur Jenis Pengupahan
          </h2>
          <p className="mt-1 text-sm text-default-600">
            Centang pegawai, lalu pilih jenis pengupahan yang berlaku untuk periode ini.
          </p>
        </div>
        <Link href={`/payroll/${periodId}`} className="btn btn-sm border border-default-200">
          Buka Draf Gaji
        </Link>
      </header>
      <form
        className="space-y-3 px-4 py-4 sm:px-5"
        onSubmit={event => {
          event.preventDefault();
          setError('');
          setMessage('');
          startTransition(async () => {
            try {
              await saveEmployeePayTypes(periodId, selected, payType);
              setMessage(`Jenis pengupahan disimpan untuk ${selected.length} pegawai.`);
              setSelected([]);
            } catch {
              setError('Jenis pengupahan gagal disimpan. Coba lagi.');
            }
          });
        }}
      >
        <fieldset disabled={pending} className="min-w-0 space-y-3">
          <PayTypeFilters
            value={filter}
            counts={counts}
            onChange={value => {
              setFilter(value);
              setSelected([]);
            }}
          />
          <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,auto)_auto]">
            <input
              className="form-input min-w-0 w-full"
              aria-label="Cari pegawai untuk pengupahan"
              placeholder="Cari ID, nama, atau bagian"
              value={query}
              onChange={event => setQuery(event.target.value)}
            />
            <select
              className="form-select min-w-0 w-full"
              aria-label="Jenis pengupahan untuk pegawai terpilih"
              value={payType}
              onChange={event => setPayType(event.target.value)}
            >
              <option value="">Pilih jenis pengupahan</option>
              {Object.entries(payTypeLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="btn btn-sm bg-primary text-white"
              disabled={!selected.length || !payType}
            >
              {pending ? 'Menyimpan…' : `Simpan (${selected.length} dipilih)`}
            </button>
          </div>
          <ul className="max-h-[55vh] divide-y divide-default-200 overflow-auto rounded-lg border border-default-200">
            {visible.map(({ id, name, department }) => (
              <li key={id}>
                <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-default-50">
                  <input
                    type="checkbox"
                    className="form-checkbox"
                    checked={selected.includes(id)}
                    onChange={event => {
                      setSelected(ids =>
                        event.target.checked ? [...ids, id] : ids.filter(value => value !== id)
                      );
                    }}
                  />
                  <span className="min-w-0 flex-1 break-words">
                    <span className="block font-medium text-heading">{name}</span>
                    <span className="block text-xs text-default-600">
                      {id}
                      {department && ` · ${department}`}
                    </span>
                  </span>
                  <span className="rounded-full bg-default-100 px-2 py-1 text-center text-xs font-medium">
                    {payTypeLabels[getEmployeePayType(assignments, id) ?? 'UNASSIGNED']}
                  </span>
                </label>
              </li>
            ))}
            {!visible.length && <li className="p-3 text-sm">Tidak ada pegawai yang cocok.</li>}
          </ul>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="text-sm">
            {message}
          </p>
        )}
      </form>
    </section>
  );
}
