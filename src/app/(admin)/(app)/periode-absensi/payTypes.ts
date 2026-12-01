export const payTypeLabels = {
  HARIAN: 'Harian',
  BULANAN: 'Bulanan',
  UNASSIGNED: 'Belum ditentukan',
} as const;

export type PayTypeFilter = keyof typeof payTypeLabels | 'ALL';
export type EmployeePayTypes = Partial<Record<string, 'HARIAN' | 'BULANAN'>>;

export function getEmployeePayType(assignments: EmployeePayTypes, employeeId: string) {
  return Object.hasOwn(assignments, employeeId) ? assignments[employeeId] : undefined;
}
