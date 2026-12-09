'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { databaseId } from '../periode-absensi/db';
import {
  defaultComponents,
  emptyPaymentDetails,
  maxRupiah,
  paymentDetailFields,
  rateFields,
  type PayrollComponents,
  type PayrollConfig,
} from './payrollData';
import { isPtkpStatus, type PtkpStatus } from './pph21';
import { requirePayrollSession } from './requirePayrollSession';

function isMoney(value: number) {
  return Number.isSafeInteger(value) && value >= 0 && value <= maxRupiah;
}

function normalizePaymentDetails(details: PayrollComponents['paymentDetails']) {
  if (details === undefined) return;
  if (!details || typeof details !== 'object') throw new Error('Data rekening tidak valid.');

  const normalized = { ...emptyPaymentDetails };
  for (const field of paymentDetailFields) {
    const input = details[field.key];
    if (typeof input !== 'string') throw new Error('Data rekening tidak valid.');
    const value = input.trim();
    if (
      value.length > field.maxLength ||
      (value && 'pattern' in field && !new RegExp(`^${field.pattern}$`).test(value))
    ) {
      throw new Error(`${field.label} tidak valid.`);
    }
    normalized[field.key] = value;
  }
  return normalized;
}

async function verifyPeriodEmployees(dataGroupId: bigint, ids: string[]) {
  const employees = await prisma.attendanceLog.findMany({
    where: { dataGroupId, employeeId: { in: ids } },
    distinct: ['employeeId'],
    select: { employeeId: true },
  });
  const validIds = new Set(employees.map(employee => employee.employeeId));
  if (ids.some(id => !validIds.has(id))) {
    throw new Error('Daftar pegawai periode telah berubah.');
  }
}

async function writeDraft(dataGroupId: bigint, version: number, config: PayrollConfig) {
  if (version === 0) {
    await prisma.payrollDraft.create({ data: { dataGroupId, config } });
  } else {
    const result = await prisma.payrollDraft.updateMany({
      where: { dataGroupId, version },
      data: { config, version: { increment: 1 } },
    });
    if (!result.count) throw new Error('Draf sudah berubah. Muat ulang halaman.');
  }
  revalidatePath(`/payroll/${dataGroupId}`);
  revalidatePath('/payroll');
  revalidatePath('/pengajuan-gaji');
  return version + 1;
}

export async function savePayrollDraft(periodId: string, version: number, config: PayrollConfig) {
  await requirePayrollSession();
  const dataGroupId = databaseId(periodId);
  if (
    !dataGroupId ||
    !Number.isSafeInteger(version) ||
    version < 0 ||
    !config?.rates ||
    !rateFields.every(({ key }) => isMoney(config.rates[key])) ||
    config.rates.daily === 0 ||
    (config.rates.monthlyBase !== undefined && !isMoney(config.rates.monthlyBase)) ||
    !Array.isArray(config.employees)
  ) {
    throw new Error('Pengaturan payroll tidak valid.');
  }

  const ids = new Set<string>();
  const draftEmployees: PayrollConfig['employees'] = [];
  for (const entry of config.employees) {
    const { employeeId, components } = entry ?? {};
    if (
      typeof employeeId !== 'string' ||
      !employeeId.trim() ||
      employeeId.length > 50 ||
      ids.has(employeeId) ||
      !components ||
      (components.scheme !== 'daily' && components.scheme !== 'monthly') ||
      (components.ptkp != null && !isPtkpStatus(components.ptkp)) ||
      (components.bpjsEnabled !== undefined && typeof components.bpjsEnabled !== 'boolean') ||
      ![
        components.monthlyBase,
        components.allowance,
        components.incentive,
        components.otherDeduction,
      ].every(isMoney) ||
      !Number.isSafeInteger(components.deductedDays) ||
      components.deductedDays < 0 ||
      components.deductedDays > 366
    ) {
      throw new Error('Komponen payroll pegawai tidak valid.');
    }
    const paymentDetails = normalizePaymentDetails(components.paymentDetails);
    draftEmployees.push({
      employeeId,
      components: paymentDetails ? { ...components, paymentDetails } : components,
    });
    ids.add(employeeId);
  }
  await verifyPeriodEmployees(dataGroupId, [...ids]);

  const { daily, overtimeL, overtimeLB, monthlyBase } = config.rates;
  return writeDraft(dataGroupId, version, {
    ...config,
    rates: { daily, overtimeL, overtimeLB, ...(monthlyBase === undefined ? {} : { monthlyBase }) },
    employees: draftEmployees,
  });
}

export async function savePayrollPtkp(
  periodId: string,
  version: number,
  changes: { employeeId: string; ptkp: PtkpStatus | null }[]
) {
  await requirePayrollSession();
  const dataGroupId = databaseId(periodId);
  if (!dataGroupId || !Number.isSafeInteger(version) || version < 1 || !Array.isArray(changes)) {
    throw new Error('Data PTKP tidak valid.');
  }

  const updates = new Map<string, PtkpStatus | null>();
  for (const change of changes) {
    const { employeeId, ptkp } = change ?? {};
    if (
      typeof employeeId !== 'string' ||
      !employeeId.trim() ||
      employeeId.length > 50 ||
      updates.has(employeeId) ||
      (ptkp !== null && !isPtkpStatus(ptkp))
    ) {
      throw new Error('Data PTKP pegawai tidak valid.');
    }
    updates.set(employeeId, ptkp);
  }
  if (!updates.size) return version;

  const [draft] = await Promise.all([
    prisma.payrollDraft.findUnique({ where: { dataGroupId, version }, select: { config: true } }),
    verifyPeriodEmployees(dataGroupId, [...updates.keys()]),
  ]);
  if (!draft) throw new Error('Draf sudah berubah. Muat ulang halaman.');

  const config = draft.config as PayrollConfig;
  const employees = new Map(config.employees.map(entry => [entry.employeeId, entry]));
  for (const [employeeId, ptkp] of updates) {
    const saved = employees.get(employeeId);
    employees.set(employeeId, {
      ...saved,
      employeeId,
      components: { ...(saved?.components ?? defaultComponents), ptkp },
    });
  }
  return writeDraft(dataGroupId, version, { ...config, employees: [...employees.values()] });
}
