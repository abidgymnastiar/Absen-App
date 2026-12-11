import { attendanceCategories, formatRate, type AttendanceReport } from './attendanceReport';

export const attendanceReportColors = {
  present: '#008856',
  sickWithLetter: '#3273D5',
  sickWithoutLetter: '#E96928',
  permission: '#E7A100',
  absent: '#D81B52',
  other: '#939BA9',
} satisfies Record<(typeof attendanceCategories)[number]['id'], string>;

export function attendanceDistributionSvg(report: AttendanceReport) {
  const center = 82;
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = attendanceCategories.map(({ id }) => {
    const length = (report.totals[id] / report.employeeWorkDays) * circumference;
    if (!length) return '';
    const circle = `<circle cx="${center}" cy="${center}" r="${radius}" stroke="${attendanceReportColors[id]}" stroke-dasharray="${length} ${circumference}" stroke-dashoffset="${-offset}"/>`;
    offset += length;
    return circle;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="164" height="164" viewBox="0 0 164 164">
    <g fill="none" stroke-width="24" transform="rotate(-90 ${center} ${center})">
      <circle cx="${center}" cy="${center}" r="${radius}" stroke="#E2E8F0"/>
      ${segments.join('')}
    </g>
    <g font-family="Roboto" text-anchor="middle">
      <text x="${center}" y="81" font-size="22" font-weight="bold" fill="#008856">${formatRate(report.totals.present, report.employeeWorkDays)}</text>
      <text x="${center}" y="99" font-size="10" fill="#5B6D83">Hadir</text>
    </g>
  </svg>`;
}

export function attendanceTrendSvg(days: AttendanceReport['daily']) {
  const width = 525;
  const left = 36;
  const right = 509;
  const top = 12;
  const bottom = 135;
  const x = (index: number) =>
    days.length <= 1 ? (left + right) / 2 : left + (index * (right - left)) / (days.length - 1);
  const y = (rate: number) => bottom - rate * (bottom - top);
  const grid = [100, 75, 50, 25, 0].map(value => {
    const position = y(value / 100);
    return `<line x1="${left}" y1="${position}" x2="${right}" y2="${position}" stroke="#DFE6EE"/>
      <text x="${left - 7}" y="${position + 3}" text-anchor="end">${value}%</text>`;
  });
  const ticks = Math.min(days.length, 8);
  const dates = Array.from({ length: ticks }, (_, tick) => {
    const index = ticks === 1 ? 0 : Math.round((tick * (days.length - 1)) / (ticks - 1));
    const date = days[index].date;
    return `<text x="${x(index)}" y="153" text-anchor="middle">${date.slice(8, 10)}/${date.slice(5, 7)}</text>`;
  });

  const runs: { x: number; y: number }[][] = [];
  let run: { x: number; y: number }[] = [];
  days.forEach(({ workDays, present }, index) => {
    if (workDays) run.push({ x: x(index), y: y(present / workDays) });
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  });
  if (run.length) runs.push(run);
  const series = runs.map(points => {
    const coordinates = points.map(point => `${point.x},${point.y}`).join(' ');
    const area = `<polygon points="${points[0].x},${bottom} ${coordinates} ${points.at(-1)!.x},${bottom}" fill="url(#trend-fill)"/>`;
    const line = `<polyline points="${coordinates}" fill="none" stroke="#377ADB" stroke-width="1.6" stroke-linejoin="round"/>`;
    const markers =
      points.length === 1 || days.length <= 31
        ? points
            .map(
              point =>
                `<circle cx="${point.x}" cy="${point.y}" r="2.2" fill="#FFFFFF" stroke="#377ADB"/>`
            )
            .join('')
        : '';
    return points.length > 1 ? area + line + markers : markers;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="160" viewBox="0 0 ${width} 160">
    <defs><linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#D3E3FA"/><stop offset="1" stop-color="#F4F8FD"/>
    </linearGradient></defs>
    <g font-family="Roboto" font-size="9" fill="#5B6D83">${grid.join('')}${dates.join('')}</g>
    ${series.join('')}
  </svg>`;
}
