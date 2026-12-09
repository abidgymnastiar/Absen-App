import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  calculatePayroll,
  emptyPaymentDetails,
  maxRupiah,
  paymentDetailFields,
  rupiah,
  type PayrollComponents,
  type PayrollEmployee,
  type PayrollRates,
} from '../payrollData';
import { isPtkpStatus, ptkpStatuses } from '../pph21';

const fields = [
  { key: 'deductedDays', label: 'Hari potong absensi', max: 366, monthly: true },
  { key: 'allowance', label: 'Tunjangan (Rp)', max: maxRupiah },
  { key: 'incentive', label: 'Insentif Pencapaian Target (Rp)', max: maxRupiah },
  { key: 'otherDeduction', label: 'Potongan (Rp)', max: maxRupiah },
] as const;

export default function PayrollComponentsDialog({
  employee,
  rates,
  initialComponents,
  schemeLocked,
  potDays,
  pending,
  error,
  onSave,
  onClose,
}: {
  employee: PayrollEmployee;
  rates: PayrollRates;
  initialComponents: PayrollComponents;
  schemeLocked: boolean;
  potDays?: number;
  pending: boolean;
  error: string;
  onSave: (components: PayrollComponents) => Promise<boolean>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [components, setComponents] = useState(initialComponents);
  const result = calculatePayroll(employee, rates, components, potDays);

  useEffect(() => {
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending && (await onSave(components))) dialog.current?.close();
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="payroll-components-title"
      className="fixed inset-0 m-auto max-h-[90dvh] w-11/12 max-w-lg overflow-y-auto rounded-lg bg-card text-default-800 backdrop:bg-black/50"
      onClose={onClose}
      onCancel={event => {
        if (pending) event.preventDefault();
      }}
    >
      <form onSubmit={submit}>
        <div className="space-y-1 border-b border-default-200 px-5 py-4">
          <h2 id="payroll-components-title" className="font-semibold text-heading">
            Atur Komponen Gaji
          </h2>
          <p className="text-sm text-default-600">{employee.name || employee.employeeId}</p>
        </div>
        <fieldset disabled={pending} className="grid gap-3 p-5 text-sm sm:grid-cols-2">
          <label className="space-y-1 sm:col-span-2">
            <span>Skema gaji</span>
            <select
              className="form-input"
              value={components.scheme}
              disabled={schemeLocked}
              onChange={event => {
                const scheme = event.target.value === 'monthly' ? 'monthly' : 'daily';
                setComponents(previous => ({ ...previous, scheme }));
              }}
            >
              <option value="daily">Harian</option>
              <option value="monthly">Bulanan</option>
            </select>
            {schemeLocked && (
              <span className="block text-default-600">
                Diatur melalui Jenis Pengupahan di Rekap Absensi.
              </span>
            )}
          </label>
          {components.scheme === 'monthly' && (
            <p className="rounded-md bg-default-100 p-2 text-default-700 sm:col-span-2">
              Gaji pokok bulanan <strong>{rupiah.format(result.basePay)}</strong>
              <span className="block text-xs">Diatur di Tarif Payroll.</span>
            </p>
          )}
          {fields.map(field =>
            ('monthly' in field && components.scheme !== 'monthly') ||
            (field.key === 'incentive' && components.scheme === 'monthly') ? null : (
              <label key={field.key} className="space-y-1">
                <span>
                  {field.key === 'deductedDays' && potDays !== undefined
                    ? 'POT dari Rekap Absensi'
                    : field.label}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={field.max}
                  step={1}
                  className="form-input tabular-nums"
                  placeholder="–"
                  value={
                    field.key === 'deductedDays' && potDays !== undefined
                      ? potDays
                      : components[field.key] || ''
                  }
                  readOnly={field.key === 'deductedDays' && potDays !== undefined}
                  onChange={event => {
                    const value = Number(event.target.value);
                    setComponents(previous => ({ ...previous, [field.key]: value }));
                  }}
                />
              </label>
            )
          )}
          {components.scheme === 'monthly' && (
            <p className="text-xs text-default-600 sm:col-span-2">
              Potongan absensi {rupiah.format(result.attendanceDeduction)}
            </p>
          )}
          <label className="space-y-1">
            <span>Status PTKP</span>
            <select
              className="form-input"
              value={components.ptkp ?? ''}
              onChange={event => {
                const value = event.target.value;
                setComponents(previous => ({
                  ...previous,
                  ptkp: isPtkpStatus(value) ? value : null,
                }));
              }}
            >
              <option value="">Belum diisi</option>
              {ptkpStatuses.map(status => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center gap-2 self-end py-2">
            <input
              type="checkbox"
              className="form-checkbox"
              checked={components.bpjsEnabled !== false}
              onChange={event => {
                const bpjsEnabled = event.target.checked;
                setComponents(previous => ({ ...previous, bpjsEnabled }));
              }}
            />
            <span>Kenakan iuran BPJS</span>
          </label>
          <fieldset className="grid min-w-0 gap-3 rounded-lg border border-default-200 p-3 sm:col-span-2 sm:grid-cols-2">
            <legend className="px-1 font-semibold text-heading">NIK dan Rekening</legend>
            {paymentDetailFields.map(field => {
              const numeric = 'pattern' in field;
              return (
                <label key={field.key} className="space-y-1">
                  <span>{field.label}</span>
                  <input
                    type="text"
                    inputMode={numeric ? 'numeric' : undefined}
                    maxLength={field.maxLength}
                    pattern={numeric ? field.pattern : undefined}
                    title={'hint' in field ? field.hint : undefined}
                    className={`form-input ${numeric ? 'tabular-nums' : ''}`}
                    value={components.paymentDetails?.[field.key] ?? ''}
                    onChange={event => {
                      const value = event.target.value;
                      setComponents(previous => ({
                        ...previous,
                        paymentDetails: {
                          ...(previous.paymentDetails ?? emptyPaymentDetails),
                          [field.key]: value,
                        },
                      }));
                    }}
                  />
                  {'hint' in field && (
                    <span className="block text-xs text-default-600">{field.hint}</span>
                  )}
                </label>
              );
            })}
          </fieldset>
          {error && (
            <p role="alert" className="text-sm text-danger sm:col-span-2">
              {error}
            </p>
          )}
        </fieldset>
        <div className="flex justify-end gap-2 border-t border-default-200 px-5 py-3">
          <button
            type="button"
            className="btn btn-sm border border-default-200"
            disabled={pending}
            onClick={() => dialog.current?.close()}
          >
            Batal
          </button>
          <button type="submit" className="btn btn-sm bg-primary text-white" disabled={pending}>
            {pending ? 'Menyimpan…' : 'Simpan ke Draf'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
