import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { Content, ContentText, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Period } from '../periode-absensi/periods';
import { payTypeLabels, type PayTypeFilter } from '../periode-absensi/payTypes';
import { attendanceCategories, formatRate, type AttendanceReport } from './attendanceReport';
import {
  attendanceDistributionSvg,
  attendanceReportColors,
  attendanceTrendSvg,
} from './attendanceReportCharts';

const palette = {
  heading: '#142C49',
  secondary: '#5B6D83',
  accent: '#2B6FD2',
  surface: '#EFF4F9',
  line: '#D6E0EB',
};
const number = new Intl.NumberFormat('id-ID');
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });

function heading(text: string): ContentText {
  return { text, style: 'sectionTitle' };
}

function reportHeader(title: string, subtitle: string): Content {
  return {
    stack: [
      { text: 'ANALISIS KEHADIRAN', fontSize: 9, bold: true, color: palette.accent },
      { text: title, fontSize: 25, bold: true, margin: [0, 5, 0, 4] },
      { text: subtitle, fontSize: 10, color: palette.secondary },
      {
        canvas: [
          { type: 'line', x1: 0, y1: 0, x2: 525, y2: 0, lineWidth: 0.7, lineColor: palette.line },
        ],
        margin: [0, 11, 0, 0],
      },
    ],
    margin: [0, 0, 0, 16],
  };
}

function shadedBlock(stack: Content[]): Content {
  return {
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 11,
      paddingRight: () => 11,
      paddingTop: () => 10,
      paddingBottom: () => 10,
    },
    table: { widths: ['*'], body: [[{ stack, fillColor: palette.surface }]] },
  };
}

function metric(label: string, value: string, detail: string, color: string): Content {
  return shadedBlock([
    { text: label, fontSize: 9, bold: true, color: palette.secondary },
    { text: value, fontSize: 24, bold: true, color, margin: [0, 4, 0, 4] },
    { text: detail, fontSize: 9, color: palette.secondary },
  ]);
}

function distribution(report: AttendanceReport): Content {
  return {
    columns: [
      { svg: attendanceDistributionSvg(report), width: 166 },
      {
        width: '*',
        stack: attendanceCategories.map(({ id, label }) => ({
          columns: [
            {
              width: 10,
              canvas: [
                { type: 'rect', x: 0, y: 2, w: 8, h: 8, r: 2, color: attendanceReportColors[id] },
              ],
            },
            { text: label, width: '*' },
            {
              text: number.format(report.totals[id]),
              color: palette.secondary,
              alignment: 'right',
              width: 40,
            },
            {
              text: formatRate(report.totals[id], report.employeeWorkDays),
              alignment: 'right',
              width: 53,
              bold: true,
            },
          ],
          columnGap: 6,
          margin: [0, 0, 0, 10],
          fontSize: 10,
        })),
        margin: [0, 12, 0, 0],
      },
    ],
    columnGap: 22,
    margin: [0, 0, 0, 12],
  };
}

function evaluationNotes(report: AttendanceReport): string[] {
  const rankedDays = report.daily
    .filter(day => day.workDays > 0)
    .sort((a, b) => a.present / a.workDays - b.present / b.workDays);
  const lowest = rankedDays[0];
  const highest = rankedDays.at(-1);
  const describe = (day: AttendanceReport['daily'][number]) =>
    `${date.format(new Date(day.date))} dengan ${formatRate(day.present, day.workDays)} (${number.format(day.present)} dari ${number.format(day.workDays)} karyawan).`;
  const notes = [
    `${number.format(report.presentEmployees)} dari ${number.format(report.rows.length)} karyawan tercatat hadir setidaknya satu hari.`,
  ];
  if (highest) notes.push(`Kehadiran tertinggi tercatat pada ${describe(highest)}`);
  if (lowest && highest && lowest.present / lowest.workDays < highest.present / highest.workDays) {
    notes.push(`Kehadiran terendah tercatat pada ${describe(lowest)}`);
  }
  if (report.totals.other) {
    notes.push(
      `${number.format(report.totals.other)} hari-karyawan berstatus lainnya dan perlu ditinjau.`
    );
  }
  return notes;
}

function employeeComparison(title: string, rows: AttendanceReport['rows'], color: string): Content {
  const barWidth = 245;

  return {
    stack: [
      { text: title, bold: true, color: palette.secondary, margin: [0, 2, 0, 10] },
      ...rows.map<Content>(({ employee, counts, workDays }) => ({
        unbreakable: true,
        columns: [
          {
            width: '*',
            stack: [
              { text: employee.name, bold: true },
              {
                text: [employee.department, payTypeLabels[employee.payType]]
                  .filter(Boolean)
                  .join(' · '),
                color: palette.secondary,
                fontSize: 9,
                margin: [0, 2, 0, 0],
              },
            ],
          },
          {
            width: barWidth,
            margin: [0, 2, 0, 0],
            canvas: [
              { type: 'rect', x: 0, y: 0, w: barWidth, h: 12, r: 3, color: '#E2E8F0' },
              ...(counts.present
                ? [
                    {
                      type: 'rect' as const,
                      x: 0,
                      y: 0,
                      w: (counts.present / workDays) * barWidth,
                      h: 12,
                      r: 3,
                      color,
                    },
                  ]
                : []),
            ],
          },
          {
            text: formatRate(counts.present, workDays),
            width: 43,
            alignment: 'right',
            color,
            bold: true,
          },
        ],
        columnGap: 10,
        margin: [0, 0, 0, 11],
      })),
    ],
  };
}

function employeeTable(report: AttendanceReport): Content {
  const headers = [
    'Karyawan',
    'Hari kerja',
    'Hadir',
    'Sakit\ndengan surat',
    'Sakit\ntanpa surat',
    'Izin\nlainnya',
    'TK',
    'Status\nlainnya',
  ];

  return {
    style: 'employeeTable',
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      fillColor: row => (row === 0 ? palette.heading : row % 2 ? palette.surface : null),
      paddingTop: () => 6,
      paddingBottom: () => 6,
      paddingLeft: () => 5,
      paddingRight: () => 5,
    },
    table: {
      headerRows: 1,
      keepWithHeaderRows: 1,
      dontBreakRows: true,
      widths: ['*', 34, 26, 56, 56, 32, 19, 34],
      body: [
        headers.map((text, index) => ({
          text,
          color: '#FFFFFF',
          bold: true,
          alignment: index === 0 ? 'left' : 'right',
        })),
        ...report.rows.map<TableCell[]>(({ employee, counts, workDays }) => [
          {
            stack: [
              { text: employee.name, bold: true },
              {
                text: [employee.id, employee.department, payTypeLabels[employee.payType]]
                  .filter(Boolean)
                  .join(' · '),
                fontSize: 8,
                color: palette.secondary,
                margin: [0, 2, 0, 0],
              },
            ],
          },
          ...[
            workDays,
            counts.present,
            counts.sickWithLetter,
            counts.sickWithoutLetter,
            counts.permission,
            counts.absent,
            counts.other,
          ].map(value => ({ text: number.format(value), alignment: 'right' as const })),
        ]),
      ],
    },
  };
}

function followUp(report: AttendanceReport): Content {
  const actions = [
    ...(report.totals.other
      ? [
          [
            'Validasi data absensi',
            `Periksa ${number.format(report.totals.other)} hari-karyawan berstatus lainnya, termasuk catatan yang belum lengkap.`,
          ],
        ]
      : []),
    ...(report.totals.absent
      ? [
          [
            'Tinjau ketidakhadiran',
            `Konfirmasi ${number.format(report.totals.absent)} hari-karyawan tanpa keterangan.`,
          ],
        ]
      : []),
    [
      'Tinjau target KPI',
      'Bandingkan hasil periode ini dengan target kehadiran yang berlaku sebelum menetapkan penilaian.',
    ],
  ];

  return {
    unbreakable: true,
    stack: [
      heading('05 / Rekomendasi tindak lanjut'),
      ...actions.map(
        ([title, detail]): Content => ({
          stack: [
            shadedBlock([
              { text: title, bold: true, margin: [0, 0, 0, 3] },
              { text: detail, color: palette.secondary },
            ]),
          ],
          margin: [0, 0, 0, 5],
        })
      ),
    ],
    margin: [0, 8, 0, 0],
  };
}

function buildReportPdf(
  period: Period,
  report: AttendanceReport,
  payType: PayTypeFilter
): TDocumentDefinitions {
  const [first] = report.daily;
  const last = report.daily.at(-1);
  const range =
    first && last ? date.formatRange(new Date(first.date), new Date(last.date)) : period.name;
  const payTypeLabel = payType === 'ALL' ? 'Semua jenis pengupahan' : payTypeLabels[payType];
  const eligibleRows = report.rows.filter(row => row.workDays > 0);
  const attendanceRate = (row: AttendanceReport['rows'][number]) =>
    row.counts.present / row.workDays;
  const lowestAttendance = eligibleRows
    .filter(row => row.counts.present < row.workDays)
    .sort((a, b) => attendanceRate(a) - attendanceRate(b))
    .slice(0, 5);
  const highestAttendance = eligibleRows
    .sort((a, b) => attendanceRate(b) - attendanceRate(a))
    .slice(0, 3);

  return {
    info: { title: 'Laporan KPI Kehadiran', subject: period.name },
    pageSize: 'A4',
    pageMargins: [35, 28, 35, 42],
    defaultStyle: { fontSize: 10, color: palette.heading },
    styles: {
      sectionTitle: { fontSize: 15, bold: true, margin: [0, 0, 0, 9] },
      caption: { fontSize: 9, color: palette.secondary, margin: [0, 5, 0, 12] },
      employeeTable: { fontSize: 9 },
    },
    background: (_page, size) => ({
      canvas: [{ type: 'rect', x: 0, y: 0, w: size.width, h: 6, color: palette.heading }],
    }),
    footer: (page, pages) => ({
      columns: [
        { text: 'Laporan KPI Kehadiran', color: palette.secondary },
        { text: `${page} / ${pages}`, color: palette.secondary, alignment: 'right' },
      ],
      fontSize: 8,
      margin: [35, 14, 35, 0],
    }),
    content: [
      reportHeader('Laporan KPI Kehadiran', `Periode ${period.name} · ${range} · ${payTypeLabel}`),
      {
        columns: [
          metric(
            'TINGKAT KEHADIRAN',
            formatRate(report.totals.present, report.employeeWorkDays),
            `${number.format(report.totals.present)} hari-karyawan hadir`,
            attendanceReportColors.present
          ),
          metric(
            'TOTAL HARI-KARYAWAN',
            number.format(report.employeeWorkDays),
            `${number.format(report.rows.length)} karyawan · ${number.format(report.workingDates)} hari kerja`,
            palette.heading
          ),
          metric(
            'STATUS LAINNYA',
            formatRate(report.totals.other, report.employeeWorkDays),
            `${number.format(report.totals.other)} hari-karyawan`,
            palette.secondary
          ),
        ],
        columnGap: 8,
        margin: [0, 0, 0, 18],
      },
      heading('01 / Distribusi kehadiran'),
      distribution(report),
      heading('02 / Tren kehadiran harian'),
      { svg: attendanceTrendSvg(report.daily), width: 525 },
      {
        text: 'Persentase dihitung dari jumlah karyawan hadir dibagi jumlah karyawan terjadwal pada setiap tanggal.',
        style: 'caption',
      },
      shadedBlock([
        { text: 'CATATAN EVALUASI', bold: true, margin: [0, 0, 0, 4] },
        ...evaluationNotes(report).map<ContentText>(text => ({
          text,
          margin: [0, 2, 0, 0],
        })),
      ]),
      {
        pageBreak: 'before',
        stack: [
          reportHeader(
            'Evaluasi per karyawan',
            `${number.format(report.rows.length)} karyawan · ${range} · ${payTypeLabel}`
          ),
        ],
      },
      heading('03 / Perbandingan tingkat kehadiran'),
      employeeComparison(
        'Tingkat kehadiran tertinggi',
        highestAttendance,
        attendanceReportColors.present
      ),
      ...(lowestAttendance.length
        ? [employeeComparison('Tingkat kehadiran terendah', lowestAttendance, palette.accent)]
        : []),
      heading('04 / Rekap status (hari)'),
      employeeTable(report),
      { text: 'TK = Tanpa Keterangan. Hari kerja dihitung per karyawan.', style: 'caption' },
      followUp(report),
    ],
  };
}

export async function exportAttendanceReport(
  period: Period,
  report: AttendanceReport,
  payType: PayTypeFilter
) {
  const pdf = pdfMake.createPdf(
    buildReportPdf(period, report, payType),
    undefined,
    undefined,
    pdfFonts
  );
  const blob = await new Promise<Blob>((resolve, reject) => {
    const stream = pdf.getStream();
    const parts: BlobPart[] = [];
    stream.on('data', (part: Uint8Array) => parts.push(new Uint8Array(part)));
    stream.on('end', () => resolve(new Blob(parts, { type: 'application/pdf' })));
    stream.on('error', reject);
    stream.end();
  });
  const url = URL.createObjectURL(blob);
  const link = window.document.createElement('a');
  link.href = url;
  link.download = `laporan-kpi-kehadiran-${period.id}.pdf`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
