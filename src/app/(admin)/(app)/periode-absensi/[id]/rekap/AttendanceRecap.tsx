import PeriodNavigation from '../PeriodNavigation';
import { getAttendanceOvertimes, getEmployeePayTypes, getPeriod } from '../../db';
import EmployeePayTypeEditor from './EmployeePayTypeEditor';
import AttendanceSummary from './AttendanceSummary';

export default async function AttendanceRecap({
  data,
  settings,
  embedded = false,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getPeriod>>>;
  settings: boolean;
  embedded?: boolean;
}) {
  const { period, records, corrections, holidaySchedules, permissionNotes } = data;

  const dataGroupId = BigInt(period.id);
  const assignments = await getEmployeePayTypes(dataGroupId);

  if (settings) {
    const employees = new Map<string, { id: string; name: string; department: string }>();
    for (const { employeeId, employeeName, department } of records) {
      if (!employeeId.trim() || employees.has(employeeId)) continue;
      employees.set(employeeId, { id: employeeId, name: employeeName || employeeId, department });
    }

    return (
      <>
        <PeriodNavigation period={period} active="pengaturan" embedded={embedded} />
        <EmployeePayTypeEditor
          key={period.id}
          periodId={period.id}
          employees={[...employees.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'))}
          assignments={assignments}
        />
      </>
    );
  }

  const overtimeEntries = await getAttendanceOvertimes(dataGroupId);
  return (
    <>
      <PeriodNavigation period={period} active="rekap" embedded={embedded} />
      <AttendanceSummary
        key={period.id}
        period={period}
        records={records}
        corrections={corrections}
        permissionNotes={permissionNotes}
        holidaySchedules={holidaySchedules}
        overtimeEntries={overtimeEntries}
        assignments={assignments}
      />
    </>
  );
}
