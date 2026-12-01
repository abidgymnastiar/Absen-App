import { notFound } from 'next/navigation';
import PeriodNavigation from '../PeriodNavigation';
import { getAttendanceOvertimes, getEmployeePayTypes, getPeriod } from '../../db';
import EmployeePayTypeEditor from './EmployeePayTypeEditor';
import AttendanceSummary from './AttendanceSummary';

export const dynamic = 'force-dynamic';

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ pengupahan?: string }>;
}) {
  const { id } = await params;
  const data = await getPeriod(id);
  if (!data) notFound();
  const { period, records, corrections, holidaySchedules } = data;

  const query = await searchParams;
  const dataGroupId = BigInt(period.id);
  const assignments = await getEmployeePayTypes(dataGroupId);

  if (query.pengupahan === 'atur') {
    const employees = new Map<string, { id: string; name: string; department: string }>();
    for (const { employeeId, employeeName, department } of records) {
      if (!employeeId.trim() || employees.has(employeeId)) continue;
      employees.set(employeeId, { id: employeeId, name: employeeName || employeeId, department });
    }

    return (
      <main className="min-w-0">
        <PeriodNavigation period={period} active="pengaturan" />
        <EmployeePayTypeEditor
          key={period.id}
          periodId={period.id}
          employees={[...employees.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'))}
          assignments={assignments}
        />
      </main>
    );
  }

  const overtimeEntries = await getAttendanceOvertimes(dataGroupId);
  return (
    <main className="min-w-0">
      <PeriodNavigation period={period} active="rekap" />
      <AttendanceSummary
        key={period.id}
        period={period}
        records={records}
        corrections={corrections}
        holidaySchedules={holidaySchedules}
        overtimeEntries={overtimeEntries}
        assignments={assignments}
      />
    </main>
  );
}
