import { getEmployeePayType, type EmployeePayTypes } from '../periode-absensi/payTypes';
import {
  attendanceDayKey,
  getAttendanceScans,
  isScheduledHoliday,
  type Attendance,
  type AttendanceHolidaySchedule,
  type AttendanceStatus,
} from '../periode-absensi/[id]/attendanceData';
import { getOvertimeDayStatuses, type AttendanceOvertime } from '../periode-absensi/overtime';
import type { Period } from '../periode-absensi/periods';
import type { PtkpStatus } from './pph21';

export const rateFields = [
  { key: 'daily', label: 'Upah per hari' },
  { key: 'overtimeL', label: 'L per jam' },
  { key: 'overtimeLB', label: 'LB per jam' },
] as const;

export const defaultRates = {
  daily: 199823,
  overtimeL: 26780,
  overtimeLB: 30506,
};

export const defaultComponents = {
  scheme: 'daily' as 'daily' | 'monthly',
  monthlyBase: 0,
  deductedDays: 0,
  allowance: 0,
  incentive: 0,
  otherDeduction: 0,
};

export const paymentDetailFields = [
  { key: 'nik', label: 'NIK', maxLength: 16, pattern: '[0-9]{16}', hint: '16 digit angka' },
  {
    key: 'accountNumber',
    label: 'Nomor Rekening',
    maxLength: 34,
    pattern: '[0-9]+',
    hint: 'Masukkan angka tanpa spasi',
  },
  { key: 'bank', label: 'Bank', maxLength: 100 },
  { key: 'accountHolder', label: 'Nama Pemilik Rekening', maxLength: 150 },
] as const;

type PaymentDetails = Record<(typeof paymentDetailFields)[number]['key'], string>;

export const emptyPaymentDetails: PaymentDetails = {
  nik: '',
  accountNumber: '',
  bank: '',
  accountHolder: '',
};

export type PayrollComponents = typeof defaultComponents & {
  ptkp?: PtkpStatus | null;
  bpjsEnabled?: boolean;
  paymentDetails?: PaymentDetails;
};
export type PayrollRates = typeof defaultRates & { monthlyBase?: number };
export type PayrollConfig = {
  rates: PayrollRates;
  employees: { employeeId: string; components: PayrollComponents }[];
};
export type PayrollEmployee = {
  employeeId: string;
  name: string;
  position: string;
  workDays: number;
  potDays: number;
  minutesL: number;
  minutesLB: number;
};

export const defaultPayrollConfig: PayrollConfig = { rates: defaultRates, employees: [] };
export const maxRupiah = 1_000_000_000;
export const rupiah = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function resolvePayrollRates(initialConfig: PayrollConfig, assignments: EmployeePayTypes) {
  if (initialConfig.rates.monthlyBase !== undefined) return initialConfig.rates;
  const legacyMonthlyBases = new Set(
    initialConfig.employees
      .filter(({ employeeId, components }) => {
        const payType = getEmployeePayType(assignments, employeeId);
        return (
          components.monthlyBase > 0 &&
          (payType === 'BULANAN' || (!payType && components.scheme === 'monthly'))
        );
      })
      .map(({ components }) => components.monthlyBase)
  );
  return {
    ...initialConfig.rates,
    monthlyBase: legacyMonthlyBases.size === 1 ? [...legacyMonthlyBases][0] : 0,
  };
}

export function calculatePayroll(
  employee: PayrollEmployee,
  rates: PayrollRates,
  components: PayrollComponents,
  deductedDays = components.deductedDays
) {
  const monthly = components.scheme === 'monthly';
  const dailyWage = rates.daily;
  const dailyAllowance = components.allowance / 26;
  const attendanceDeduction = monthly ? Math.round((dailyWage + dailyAllowance) * deductedDays) : 0;
  const basePay = monthly ? (rates.monthlyBase ?? 0) : employee.workDays * rates.daily;
  const overtime = monthly
    ? 0
    : Math.round(
        (employee.minutesL * rates.overtimeL + employee.minutesLB * rates.overtimeLB) / 60
      );
  const incentive = monthly ? 0 : components.incentive;
  const baseSubtotal = basePay + components.allowance + incentive;
  const gross = baseSubtotal + overtime;
  const deductions = attendanceDeduction + components.otherDeduction;
  const salarySubtotal = gross - attendanceDeduction;
  const net = gross - deductions;
  return {
    basePay,
    baseSubtotal,
    incentive,
    overtime,
    dailyWage,
    dailyAllowance,
    attendanceDeduction,
    salarySubtotal,
    gross,
    deductions,
    net,
  };
}

export function getPayrollEmployees(
  period: Period,
  records: Attendance[],
  corrections: Record<string, AttendanceStatus>,
  schedules: AttendanceHolidaySchedule[],
  overtime: AttendanceOvertime[]
): PayrollEmployee[] {
  const roster = new Map<string, PayrollEmployee>();
  for (const { employeeId, employeeName, position } of records) {
    if (!employeeId) continue;
    const employee = roster.get(employeeId);
    if (employee) {
      if (!employee.position) employee.position = position;
      if (!employee.name) employee.name = employeeName;
    } else {
      roster.set(employeeId, {
        employeeId,
        name: employeeName,
        position,
        workDays: 0,
        potDays: 0,
        minutesL: 0,
        minutesLB: 0,
      });
    }
  }
  const inPeriod = (date: string) =>
    date !== '' && date >= period.startDate && date <= period.endDate;
  const { byEmployee: scans } = getAttendanceScans(records);
  const weekdays = new Map(schedules.map(({ employeeId, weekday }) => [employeeId, weekday]));
  const overtimeStatuses = getOvertimeDayStatuses(overtime);
  for (const employee of roster.values()) {
    for (const [date, scan] of scans.get(employee.employeeId) ?? []) {
      if (
        inPeriod(date) &&
        scan.masuk &&
        scan.keluar &&
        overtimeStatuses.get(attendanceDayKey(employee.employeeId, date)) === undefined &&
        corrections[attendanceDayKey(employee.employeeId, date)] === undefined &&
        !isScheduledHoliday(date, weekdays.get(employee.employeeId))
      ) {
        employee.workDays++;
      }
    }
  }
  for (const [key, status] of Object.entries(corrections)) {
    if (status !== 'H' && status !== 'POT') continue;
    const [employeeId, date] = JSON.parse(key) as [string, string];
    const employee = roster.get(employeeId);
    if (!employee || !inPeriod(date)) continue;
    if (status === 'POT') employee.potDays++;
    else if (!overtimeStatuses.has(key)) employee.workDays++;
  }
  for (const [key, status] of overtimeStatuses) {
    if (status !== 'H' || corrections[key] === 'POT') continue;
    const [employeeId, date] = JSON.parse(key) as [string, string];
    const employee = roster.get(employeeId);
    if (employee && inPeriod(date)) employee.workDays++;
  }
  for (const { employeeId, date, type, minutes } of overtime) {
    const employee = roster.get(employeeId);
    if (!employee || !inPeriod(date)) continue;
    if (type === 'L') employee.minutesL += minutes;
    else employee.minutesLB += minutes;
  }
  return [...roster.values()].sort((a, b) => a.name.localeCompare(b.name, 'id'));
}
