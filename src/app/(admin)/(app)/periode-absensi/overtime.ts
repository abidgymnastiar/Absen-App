import { attendanceDayKey } from './[id]/attendanceData';

export const overtimeLabels = {
  L: 'Lembur (L)',
  LB: 'Lembur Biasa (LB)',
} as const;

export type OvertimeType = keyof typeof overtimeLabels;

export function formatOvertimeDuration(minutes: number) {
  return `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
}

export type AttendanceOvertime = {
  employeeId: string;
  date: string;
  type: OvertimeType;
  minutes: number;
};

export function getOvertimeDayStatuses(entries: readonly AttendanceOvertime[]) {
  const statuses = new Map<string, 'H' | 'LB'>();
  for (const { employeeId, date, type } of entries) {
    const key = attendanceDayKey(employeeId, date);
    if (type === 'LB' || !statuses.has(key)) statuses.set(key, type === 'LB' ? 'LB' : 'H');
  }
  return statuses;
}
