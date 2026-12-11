'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { attendanceCategories, formatRate, type AttendanceReport } from './attendanceReport';

const axis = [100, 75, 50, 25, 0];
const chartInset = 5;
const shortDate = (date: string) => `${date.slice(8)}/${date.slice(5, 7)}`;

export function DistributionChart({ report }: { report: AttendanceReport }) {
  let offset = 0;
  const segments = attendanceCategories.flatMap(({ id, color }) => {
    const count = report.totals[id];
    if (!count) return [];
    const start = offset;
    offset += count;
    return `${color} ${start / report.employeeWorkDays}turn ${offset / report.employeeWorkDays}turn`;
  });
  const background = segments.length
    ? `conic-gradient(${segments.join(', ')})`
    : 'var(--color-default-200)';

  return (
    <section
      className="min-w-0 rounded-xl border border-default-200 bg-card p-4 shadow-sm sm:p-5"
      aria-labelledby="distribution-heading"
    >
      <h2 id="distribution-heading" className="text-base font-semibold text-default-950">
        Distribusi Kehadiran
      </h2>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-6 gap-y-4">
        <div
          className="grid size-34 shrink-0 place-items-center rounded-full sm:size-39"
          style={{ background }}
        >
          <div className="flex size-[73%] flex-col items-center justify-center rounded-full bg-card">
            <span className="text-2xl font-bold tabular-nums text-default-950">
              {formatRate(report.totals.present, report.employeeWorkDays)}
            </span>
            <span className="mt-1 text-xs font-medium text-default-600">Hadir</span>
          </div>
        </div>
        <dl className="min-w-[min(100%,13.75rem)] flex-1 space-y-2.5 text-xs sm:text-sm">
          {attendanceCategories
            .filter(({ id }) => id !== 'other' || report.totals.other > 0)
            .map(({ id, label, color }) => (
              <div key={id} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2">
                <dt className="flex items-baseline gap-2 text-default-700">
                  <span
                    className="size-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: color }}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </dt>
                <dd className="text-end tabular-nums">
                  <strong className="font-semibold text-default-950">
                    {formatRate(report.totals[id], report.employeeWorkDays)}
                  </strong>
                  <span className="ms-1.5 whitespace-nowrap text-default-600">
                    ({report.totals[id]} hari)
                  </span>
                </dd>
              </div>
            ))}
        </dl>
      </div>
      {report.totals.permission > 0 && (
        <p className="mt-3 text-xs text-default-600">
          Izin lainnya mencakup izin karena keperluan lain dan izin sakit yang belum memiliki
          keterangan mengenai surat dokter.
        </p>
      )}
      {report.totals.other > 0 && (
        <p className="mt-3 text-xs text-default-600">
          Contoh status lainnya adalah pemindaian absensi yang belum lengkap dan hari kerja yang
          belum tercatat.
        </p>
      )}
    </section>
  );
}

export function AttendanceTrend({ days }: { days: AttendanceReport['daily'] }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [activeIndex, setActiveIndex] = useState<number>();
  const active = activeIndex === undefined ? undefined : days[activeIndex];

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    function draw() {
      if (!canvas || !context) return;
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      context.scale(scale, scale);
      const baseline = height - chartInset;
      const plotWidth = width - 2 * chartInset;
      const points = days.map(({ present, workDays }, index) => ({
        x: days.length === 1 ? width / 2 : chartInset + (index * plotWidth) / (days.length - 1),
        y: workDays ? baseline - (present / workDays) * (height - 2 * chartInset) : undefined,
      }));

      const gradient = context.createLinearGradient(0, 0, 0, height);
      gradient.addColorStop(0, 'rgba(59, 130, 246, 0.30)');
      gradient.addColorStop(1, 'rgba(59, 130, 246, 0.05)');
      const runs: { x: number; y: number }[][] = [];
      let run: { x: number; y: number }[] = [];
      for (const { x, y } of points) {
        if (y !== undefined) run.push({ x, y });
        else if (run.length) {
          runs.push(run);
          run = [];
        }
      }
      if (run.length) runs.push(run);
      for (const series of runs) {
        context.beginPath();
        context.moveTo(series[0].x, series[0].y);
        for (const { x, y } of series.slice(1)) context.lineTo(x, y);
        context.strokeStyle = '#3b82f6';
        context.lineWidth = 2;
        context.lineJoin = 'round';
        context.stroke();
        context.lineTo(series.at(-1)!.x, baseline);
        context.lineTo(series[0].x, baseline);
        context.closePath();
        context.fillStyle = gradient;
        context.fill();
      }

      points.forEach(({ x, y }, index) => {
        if (y === undefined || (points.length > 30 && index !== activeIndex)) return;
        context.beginPath();
        context.arc(x, y, index === activeIndex ? 4 : 2.3, 0, 2 * Math.PI);
        context.fillStyle = '#eff6ff';
        context.fill();
        context.strokeStyle = '#3b82f6';
        context.lineWidth = 1.6;
        context.stroke();
      });
    }

    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [days, activeIndex]);

  const labelCount = Math.min(days.length, 8);
  const labelIndices = Array.from({ length: labelCount }, (_, index) =>
    labelCount === 1 ? 0 : Math.round((index * (days.length - 1)) / (labelCount - 1))
  );

  function selectPoint(event: PointerEvent<HTMLCanvasElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - left - chartInset) / Math.max(1, width - 2 * chartInset);
    setActiveIndex(
      Math.max(0, Math.min(days.length - 1, Math.round(position * (days.length - 1))))
    );
  }

  return (
    <section
      className="min-w-0 rounded-xl border border-default-200 bg-card p-4 shadow-sm sm:p-5"
      aria-labelledby="trend-heading"
    >
      <div className="flex min-h-6 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="trend-heading" className="text-base font-semibold text-default-950">
          Tren Kehadiran Harian
        </h2>
        <output aria-live="polite" className="text-xs font-medium tabular-nums text-default-700">
          {active &&
            `${shortDate(active.date)} · ${formatRate(active.present, active.workDays)} (${active.present}/${active.workDays} karyawan)`}
        </output>
      </div>
      {days.some(day => day.workDays > 0) ? (
        <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5 gap-y-1 text-xs text-default-600">
          <div
            aria-hidden="true"
            className="flex h-38 flex-col justify-between text-end leading-none tabular-nums"
          >
            {axis.map(value => (
              <span key={value}>{value}%</span>
            ))}
          </div>
          <div className="relative h-38">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 inset-y-[5px] flex flex-col justify-between"
            >
              {axis.map(value => (
                <div key={value} className="border-t border-default-200" />
              ))}
            </div>
            <canvas
              ref={canvasRef}
              className="absolute inset-0 size-full rounded focus-visible:outline-2 focus-visible:outline-primary"
              aria-label="Grafik persentase kehadiran harian. Gunakan panah kiri dan kanan untuk memilih tanggal."
              tabIndex={0}
              onFocus={() => setActiveIndex(index => index ?? 0)}
              onBlur={() => setActiveIndex(undefined)}
              onPointerLeave={() => setActiveIndex(undefined)}
              onPointerDown={selectPoint}
              onPointerMove={selectPoint}
              onKeyDown={event => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const increment = event.key === 'ArrowLeft' ? -1 : 1;
                setActiveIndex(index =>
                  Math.max(0, Math.min(days.length - 1, (index ?? 0) + increment))
                );
              }}
            />
          </div>
          <div
            aria-hidden="true"
            className="relative col-start-2 mx-[5px] h-4 whitespace-nowrap text-[10px] tabular-nums sm:text-xs"
            dir="ltr"
          >
            {labelIndices.map((index, tick) => {
              const first = index === 0 && days.length > 1;
              const last = index === days.length - 1 && days.length > 1;
              return (
                <span
                  key={index}
                  className={`absolute ${first ? '' : last ? '-translate-x-full' : '-translate-x-1/2'} ${tick % 2 === 1 && !last ? 'hidden @2xl:inline' : ''}`}
                  style={{
                    left: days.length === 1 ? '50%' : `${(index * 100) / (days.length - 1)}%`,
                  }}
                >
                  {shortDate(days[index].date)}
                </span>
              );
            })}
          </div>
        </div>
      ) : (
        <p className="grid min-h-40 place-items-center text-center text-sm text-default-600">
          Belum ada hari kerja untuk ditampilkan.
        </p>
      )}
    </section>
  );
}
