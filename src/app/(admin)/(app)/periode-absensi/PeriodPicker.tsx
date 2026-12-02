'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { LuCheck, LuChevronDown } from 'react-icons/lu';
import type { Period } from './periods';

export default function PeriodPicker({
  periods,
  current,
  pathname,
}: {
  periods: Period[];
  current: Period;
  pathname: string;
}) {
  const [search, setSearch] = useState('');
  const picker = useRef<HTMLDetailsElement>(null);
  const query = search.trim().toLowerCase();
  const filtered = periods.filter(period =>
    [period.name, period.start, period.end, period.status].some(value =>
      value.toLowerCase().includes(query)
    )
  );
  if (periods.length < 2) return null;
  return (
    <details ref={picker} className="group relative w-full sm:w-auto">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 rounded-lg border border-default-200 bg-card px-3 text-sm font-medium text-heading [&::-webkit-details-marker]:hidden">
        Ganti periode
        <LuChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="absolute inset-x-0 top-full z-30 mt-2 rounded-xl border border-default-200 bg-card p-1.5 shadow-lg sm:start-auto sm:w-72">
        <input
          type="search"
          className="form-input form-input-sm mb-1 w-full"
          placeholder="Cari periode..."
          aria-label="Cari periode absensi"
          value={search}
          onChange={event => setSearch(event.target.value)}
        />
        <ul aria-label="Pilihan periode" className="max-h-60 overflow-auto">
          {filtered.map(period => (
            <li key={period.id}>
              <Link
                href={{ pathname, query: { periode: period.id } }}
                aria-current={period.id === current.id ? 'true' : undefined}
                className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-sm hover:bg-default-100 aria-[current=true]:bg-primary/10 aria-[current=true]:text-primary"
                onClick={() => {
                  setSearch('');
                  if (picker.current) {
                    picker.current.open = false;
                    picker.current.querySelector('summary')?.focus();
                  }
                }}
              >
                <span className="min-w-0 break-words">
                  <span className="block font-medium">{period.name}</span>
                  <span className="block text-xs text-default-600">
                    {period.startDate && `${period.start} – ${period.end}`}
                    {period.status !== 'Ditutup' &&
                      (period.startDate ? ` · ${period.status}` : period.status)}
                  </span>
                </span>
                {period.id === current.id && (
                  <LuCheck className="size-4 shrink-0" aria-hidden="true" />
                )}
              </Link>
            </li>
          ))}
        </ul>
        {filtered.length === 0 && (
          <p className="px-3 py-2 text-sm text-default-500">Periode tidak ditemukan.</p>
        )}
      </div>
    </details>
  );
}
