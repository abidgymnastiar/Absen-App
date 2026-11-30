import { LuCalendarDays, LuClipboardList, LuFingerprint, LuLayers, LuUsers } from 'react-icons/lu';

type AttendanceSummaryCardsProps = {
  employeeCount: number;
  presentEmployeeCount: number;
  recordCount: number;
  recordedDayCount: number;
  duplicateDayCount: number;
};

export default function AttendanceSummaryCards({
  employeeCount,
  presentEmployeeCount,
  recordCount,
  recordedDayCount,
  duplicateDayCount,
}: AttendanceSummaryCardsProps) {
  const summaries = [
    {
      label: 'Karyawan Tercatat',
      value: employeeCount,
      icon: LuUsers,
      color: 'bg-info/10 text-info',
    },
    {
      label: 'Karyawan Hadir',
      value: presentEmployeeCount,
      icon: LuFingerprint,
      color: 'bg-success/10 text-success',
    },
    {
      label: 'Catatan Absensi',
      value: recordCount,
      icon: LuClipboardList,
      color: 'bg-primary/10 text-primary',
    },
    {
      label: 'Hari dengan Catatan',
      value: recordedDayCount,
      icon: LuCalendarDays,
      color: 'bg-warning/10 text-warning',
    },
  ];

  return (
    <div className="@container mb-5 space-y-3">
      <div className="grid grid-cols-2 gap-2.5 @xl:gap-3 @4xl:grid-cols-4">
        {summaries.map(({ label, value, icon: Icon, color }) => (
          <div className="card h-full" key={label}>
            <div className="flex min-w-0 flex-col gap-2 p-3 @xl:flex-row @xl:items-center @xl:gap-3 @xl:p-4">
              <div className={`grid size-9 shrink-0 place-items-center rounded-lg ${color}`}>
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <dl className="flex flex-col">
                <dt className="text-xs leading-snug text-default-600">{label}</dt>
                <dd className="order-first text-xl font-semibold tabular-nums text-heading">
                  {value.toLocaleString('id-ID')}
                </dd>
              </dl>
            </div>
          </div>
        ))}
      </div>
      {duplicateDayCount > 0 && (
        <p className="flex items-center gap-2 rounded-md bg-info/10 px-3 py-2 text-sm text-default-800">
          <LuLayers className="size-4 shrink-0 text-info" aria-hidden="true" />
          <span>
            Ada <strong>{duplicateDayCount}</strong> kejadian duplikat untuk jenis absen yang sama,
            pada pegawai dan hari kerja yang sama.
          </span>
        </p>
      )}
    </div>
  );
}
