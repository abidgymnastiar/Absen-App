import { Workbook } from 'exceljs';
import type { Period } from '../periode-absensi/periods';
import { payTypeLabels, type PayTypeFilter } from '../periode-absensi/payTypes';
import { attendanceCategories, type AttendanceReport } from './attendanceReport';

export async function exportAttendanceReport(
  period: Period,
  report: AttendanceReport,
  department: string | null,
  payType: PayTypeFilter
) {
  const workbook = new Workbook();
  const summary = workbook.addWorksheet('Ringkasan');
  summary.getColumn(1).width = 36;
  summary.getColumn(2).width = 28;
  summary.getColumn(3).width = 16;
  summary.addRows([
    ['Periode', period.name],
    ['Rentang tanggal laporan', `${report.daily[0].date} – ${report.daily.at(-1)?.date}`],
    ['Departemen', department === null ? 'Semua' : department || 'Tanpa departemen'],
    ['Jenis pengupahan', payType === 'ALL' ? 'Semua' : payTypeLabels[payType]],
    ['Total karyawan', report.rows.length],
    ['Total hari kerja', report.workingDates],
    ['Karyawan hadir', report.presentEmployees],
    [],
    ['Status', 'Jumlah hari', 'Persentase'],
    ...attendanceCategories.map(({ id, label }) => [
      label,
      report.totals[id],
      report.totals[id] / report.employeeWorkDays,
    ]),
  ]);
  summary.getColumn(3).numFmt = '0.0%';

  const employees = workbook.addWorksheet('Rekap Karyawan');
  employees.columns = [
    { header: 'ID Karyawan', width: 24 },
    { header: 'Nama Karyawan', width: 30 },
    { header: 'Departemen', width: 22 },
    { header: 'Jenis Pengupahan', width: 22 },
    { header: 'Hari Kerja', width: 12 },
    ...attendanceCategories.map(({ label }) => ({ header: label, width: 25 })),
  ];
  employees.addRows(
    report.rows.map(({ employee, counts, workDays }) => [
      employee.id,
      employee.name,
      employee.department,
      payTypeLabels[employee.payType],
      workDays,
      ...attendanceCategories.map(({ id }) => counts[id]),
    ])
  );

  const daily = workbook.addWorksheet('Tren Harian');
  daily.columns = [
    { header: 'Tanggal', width: 16 },
    { header: 'Karyawan Terjadwal', width: 21 },
    { header: 'Karyawan Hadir', width: 18 },
    { header: 'Persentase Hadir', width: 19, style: { numFmt: '0.0%' } },
  ];
  daily.addRows(
    report.daily.map(({ date, workDays, present }) => [
      date,
      workDays,
      present,
      workDays ? present / workDays : null,
    ])
  );

  for (const sheet of [employees, daily]) {
    sheet.getRow(1).font = { bold: true };
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  }
  summary.getRow(9).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `laporan-kehadiran-${period.id}.xlsx`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
