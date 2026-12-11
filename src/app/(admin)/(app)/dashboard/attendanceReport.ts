import {
  attendanceDayKey,
  dailyIndicators,
  permissionLabels,
  resolvePermissionCategory,
  type PermissionCategory,
} from '../periode-absensi/[id]/attendanceData';
import { buildAttendanceRecap } from '../periode-absensi/[id]/rekap/buildAttendanceRecap';
import type { getPeriod } from '../periode-absensi/db';
import type { AttendanceOvertime } from '../periode-absensi/overtime';
import {
  getEmployeePayType,
  type EmployeePayTypes,
  type PayTypeFilter,
} from '../periode-absensi/payTypes';

export const attendanceCategories = [
  {
    id: 'present',
    label: 'Hadir',
    shortLabel: 'Hadir',
    color: 'var(--color-green-500)',
    background: 'bg-green-500/10',
    textColor: 'text-green-700 dark:text-green-300',
  },
  {
    id: 'sickWithLetter',
    label: permissionLabels.sickWithLetter,
    shortLabel: 'Izin Sakit (dengan Surat)',
    color: 'var(--color-blue-500)',
    background: 'bg-blue-500/10',
    textColor: 'text-blue-700 dark:text-blue-300',
  },
  {
    id: 'sickWithoutLetter',
    label: permissionLabels.sickWithoutLetter,
    shortLabel: 'Izin Sakit (tanpa Surat)',
    color: 'var(--color-orange-500)',
    background: 'bg-orange-500/10',
    textColor: 'text-orange-700 dark:text-orange-300',
  },
  {
    id: 'permission',
    label: permissionLabels.permission,
    shortLabel: permissionLabels.permission,
    color: 'var(--color-amber-400)',
    background: 'bg-amber-500/10',
    textColor: 'text-amber-700 dark:text-amber-300',
  },
  {
    id: 'absent',
    label: 'Tanpa Keterangan',
    shortLabel: 'Tanpa Ket.',
    color: 'var(--color-rose-500)',
    background: 'bg-rose-500/10',
    textColor: 'text-rose-700 dark:text-rose-300',
  },
  {
    id: 'other',
    label: 'Status Lainnya',
    shortLabel: 'Status Lainnya',
    color: 'var(--color-default-400)',
    background: 'bg-default-150',
    textColor: 'text-default-700',
  },
] as const;

type Category = (typeof attendanceCategories)[number]['id'];
type DayAttendance = { category: Category | 'off'; label: string };

export type ReportEmployee = {
  id: string;
  name: string;
  department: string;
  position: string;
  payType: Exclude<PayTypeFilter, 'ALL'>;
  days: Partial<Record<string, DayAttendance>>;
};

const nameOrder = new Intl.Collator('id', { sensitivity: 'base', numeric: true });
const percentageFormat = new Intl.NumberFormat('id-ID', {
  style: 'percent',
  maximumFractionDigits: 1,
});
const jakartaDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' });

export function formatRate(count: number, total: number) {
  return total ? percentageFormat.format(count / total) : '—';
}

export function reportDates(startDate: string, endDate: string) {
  const today = jakartaDate.format(new Date());
  const start = Date.parse(startDate);
  const end = Date.parse(endDate < today ? endDate : today);
  const rangeTooLong = end - start >= 366 * 86_400_000;
  const dates: string[] = [];
  if (startDate && endDate && !rangeTooLong) {
    for (let date = start; date <= end; date += 86_400_000) {
      dates.push(new Date(date).toISOString().slice(0, 10));
    }
  }
  return { dates, rangeTooLong };
}

function classifyAttendance(
  status: string,
  permissionCategory?: PermissionCategory
): DayAttendance {
  const text = status.trim().toLowerCase().replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  if (text === 'hadir') return { category: 'present', label: status };
  if (text === 'izin') {
    const category = permissionCategory ?? 'permission';
    return { category, label: permissionLabels[category] };
  }
  if (text === 'libur' || text === 'lembur biasa') return { category: 'off', label: status };
  if (text === 'tidak hadir' || text === 'tanpa keterangan') {
    return { category: 'absent', label: 'Tanpa Keterangan' };
  }
  return { category: 'other', label: status };
}

export function reportEmployees(
  data: NonNullable<Awaited<ReturnType<typeof getPeriod>>>,
  dates: string[],
  assignments: EmployeePayTypes,
  overtimeEntries: AttendanceOvertime[]
): ReportEmployee[] {
  const { roster, dateSet, overtimeStatuses } = buildAttendanceRecap({
    ...data,
    dates,
    overtimeEntries,
  });
  for (const [key, status] of overtimeStatuses) {
    if (status !== 'LB' || data.corrections[key] === 'POT') continue;
    const [id, date] = JSON.parse(key) as [string, string];
    if (dateSet.has(date)) roster.get(id)?.days.set(date, 'Lembur Biasa');
  }

  return [...roster]
    .filter(([id]) => id.trim())
    .map(([id, { name, department, position, days, permissionDetails }]): ReportEmployee => {
      const attendance: ReportEmployee['days'] = {};
      for (const [date, status] of days) {
        if (!status) continue;
        const permissionCategory =
          status === dailyIndicators.I.status
            ? resolvePermissionCategory(
                data.permissions[attendanceDayKey(id, date)],
                permissionDetails.get(date)
              )
            : undefined;
        attendance[date] = classifyAttendance(status, permissionCategory);
      }
      return {
        id,
        name: name.trim() || id,
        department,
        position,
        payType: getEmployeePayType(assignments, id) ?? 'UNASSIGNED',
        days: attendance,
      };
    })
    .sort((a, b) => nameOrder.compare(a.name, b.name) || nameOrder.compare(a.id, b.id));
}

export function attendanceForDay(employee: ReportEmployee, date: string): DayAttendance {
  return employee.days[date] ?? { category: 'other', label: 'Belum tercatat' };
}

function emptyCounts(): Record<Category, number> {
  return {
    present: 0,
    permission: 0,
    sickWithoutLetter: 0,
    sickWithLetter: 0,
    absent: 0,
    other: 0,
  };
}

export function summarizeReport(employees: ReportEmployee[], dates: string[]) {
  const totals = emptyCounts();
  const daily = dates.map(date => ({ date, workDays: 0, present: 0 }));
  let employeeWorkDays = 0;
  let presentEmployees = 0;

  const rows = employees.map(employee => {
    const counts = emptyCounts();
    let workDays = 0;
    for (const day of daily) {
      const { category } = attendanceForDay(employee, day.date);
      if (category === 'off') continue;
      workDays++;
      day.workDays++;
      counts[category]++;
      totals[category]++;
      if (category === 'present') day.present++;
    }
    employeeWorkDays += workDays;
    if (counts.present > 0) presentEmployees++;
    return { employee, counts, workDays };
  });

  return {
    rows,
    totals,
    employeeWorkDays,
    presentEmployees,
    daily,
    workingDates: daily.filter(day => day.workDays).length,
  };
}

export type AttendanceReport = ReturnType<typeof summarizeReport>;

export function compareAttendanceRates(
  a: AttendanceReport['rows'][number],
  b: AttendanceReport['rows'][number],
  direction: 'ascending' | 'descending'
) {
  if (!a.workDays || !b.workDays) return Number(!a.workDays) - Number(!b.workDays);
  const difference = a.counts.present * b.workDays - b.counts.present * a.workDays;
  return direction === 'ascending' ? difference : -difference;
}
