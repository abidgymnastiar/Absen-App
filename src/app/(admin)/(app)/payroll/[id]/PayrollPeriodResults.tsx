import { prisma } from '@/lib/prisma';
import { getAttendanceOvertimes, getEmployeePayTypes, getPeriod } from '../../periode-absensi/db';
import { defaultPayrollConfig, getPayrollEmployees, type PayrollConfig } from '../payrollData';
import PayrollDraft from './PayrollDraft';

export default async function PayrollPeriodResults({
  data,
}: {
  data: NonNullable<Awaited<ReturnType<typeof getPeriod>>>;
}) {
  const { period, records, corrections, holidaySchedules } = data;
  const dataGroupId = BigInt(period.id);
  const [overtime, draft, assignments] = await Promise.all([
    getAttendanceOvertimes(dataGroupId),
    prisma.payrollDraft.findUnique({ where: { dataGroupId } }),
    getEmployeePayTypes(dataGroupId),
  ]);
  const employees = getPayrollEmployees(period, records, corrections, holidaySchedules, overtime);

  return employees.length > 0 ? (
    <PayrollDraft
      key={period.id}
      periodId={period.id}
      employees={employees}
      assignments={assignments}
      overtimeEntries={overtime}
      initialConfig={(draft?.config as PayrollConfig | undefined) ?? defaultPayrollConfig}
      initialVersion={draft?.version ?? 0}
    />
  ) : (
    <div className="card">
      <p className="card-body">Belum ada pegawai di periode ini.</p>
    </div>
  );
}
