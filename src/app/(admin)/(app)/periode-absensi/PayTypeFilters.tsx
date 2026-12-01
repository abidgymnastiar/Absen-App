'use client';

import { payTypeLabels, type PayTypeFilter } from './payTypes';

export default function PayTypeFilters({
  value,
  onChange,
  counts,
}: {
  value: PayTypeFilter;
  onChange: (value: PayTypeFilter) => void;
  counts?: Record<PayTypeFilter, number>;
}) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Jenis pengupahan">
      {(['ALL', 'HARIAN', 'BULANAN', 'UNASSIGNED'] as const).map(type => (
        <button
          key={type}
          type="button"
          aria-pressed={value === type}
          onClick={() => onChange(type)}
          className={`btn btn-sm ${value === type ? 'bg-primary text-white' : 'border border-default-200'}`}
        >
          {type === 'ALL' ? 'Semua' : payTypeLabels[type]}
          {counts && ` (${counts[type]})`}
        </button>
      ))}
    </div>
  );
}
