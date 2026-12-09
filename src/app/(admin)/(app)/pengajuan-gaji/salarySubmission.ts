import type { PayrollComponents } from '../payroll/payrollData';
import { calculateMonthlyPph21 } from '../payroll/pph21';

const bpjsSalaryBase = 5_195_401;

export function calculateSalarySubmission(
  totalSalary: number,
  { ptkp, bpjsEnabled = true }: Pick<PayrollComponents, 'ptkp' | 'bpjsEnabled'>,
  productionDeduction: number
) {
  const bpjsBase = bpjsEnabled ? bpjsSalaryBase : 0;
  const employmentBpjs = bpjsBase * 0.02;
  const healthBpjs = bpjsBase * 0.01;
  const employerBpjs = bpjsBase * (0.0024 + 0.003 + 0.04); // JKK, JKM, dan BPJS Kesehatan
  const grossIncome = totalSalary + employerBpjs - productionDeduction;
  const pph21 = calculateMonthlyPph21(grossIncome, ptkp);
  const takeHomePay =
    totalSalary - employmentBpjs - healthBpjs - productionDeduction - (pph21?.amount ?? 0);

  return { employmentBpjs, healthBpjs, pph21, takeHomePay };
}
