import { fields, type Attendance } from './attendanceData';

export default function AttendanceFields({
  record,
  required = false,
  identityOnly = false,
}: {
  record?: Attendance;
  required?: boolean;
  identityOnly?: boolean;
}) {
  const visibleFields = identityOnly
    ? fields.filter(({ key }) =>
        ['employeeId', 'employeeName', 'site', 'department', 'position'].includes(key)
      )
    : fields;
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {visibleFields.map(({ key, label, type, maxLength }) => (
        <label key={key} className="space-y-1 text-sm">
          <span>{label}</span>
          <input
            className="form-input"
            name={key}
            type={type}
            maxLength={maxLength}
            defaultValue={record?.[key] ?? ''}
            readOnly={identityOnly && Boolean(record) && key === 'employeeId'}
            required={required && ['employeeId', 'employeeName', 'date'].includes(key)}
            step={type === 'time' ? 1 : undefined}
          />
        </label>
      ))}
    </div>
  );
}
