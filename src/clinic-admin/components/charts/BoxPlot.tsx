import React, { useMemo } from 'react';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';

export type BoxPlotSeries = {
  label: string;
  values: number[];
};

type BoxStats = {
  label: string;
  min: number;
  q1: number;
  median: number;
  q3: number;
  max: number;
  outliers: number[];
};

const quantile = (sorted: number[], q: number) => {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base];
};

const computeStats = (s: BoxPlotSeries): BoxStats => {
  const sorted = [...s.values].filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const median = quantile(sorted, 0.5);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;
  const lo = q1 - 1.5 * iqr;
  const hi = q3 + 1.5 * iqr;
  const inFence = sorted.filter((v) => v >= lo && v <= hi);
  const outliers = sorted.filter((v) => v < lo || v > hi);
  return {
    label: s.label,
    min: inFence.length ? inFence[0] : 0,
    q1,
    median,
    q3,
    max: inFence.length ? inFence[inFence.length - 1] : 0,
    outliers,
  };
};

export const BoxPlot: React.FC<{
  series: BoxPlotSeries[];
  height?: number;
  valueFormatter?: (n: number) => string;
}> = ({ series, height = 280, valueFormatter = (n) => `${Math.round(n)}` }) => {
  const stats = useMemo(() => series.map(computeStats), [series]);
  if (!series?.length) {
    return <ReportEmptyState title="No variance data available" height={height} />;
  }
  const allVals = stats.flatMap((s) => [s.min, s.max, ...s.outliers]);
  const yMin = Math.min(...allVals, 0);
  const yMax = Math.max(...allVals, 1);
  const pad = 28;
  const w = 600;
  const h = height;
  const innerH = h - pad * 2;
  const innerW = w - pad * 2;
  const colW = innerW / Math.max(stats.length, 1);
  const yScale = (v: number) => pad + innerH - ((v - yMin) / (yMax - yMin || 1)) * innerH;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ maxHeight: h }}>
        {/* y axis grid */}
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const v = yMin + t * (yMax - yMin);
          const y = yScale(v);
          return (
            <g key={t}>
              <line x1={pad} x2={w - pad} y1={y} y2={y} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <text x={4} y={y + 4} fontSize={10} fill="hsl(var(--muted-foreground))">{valueFormatter(v)}</text>
            </g>
          );
        })}
        {stats.map((s, i) => {
          const cx = pad + colW * i + colW / 2;
          const boxW = Math.min(48, colW * 0.55);
          const x = cx - boxW / 2;
          return (
            <g key={s.label}>
              {/* whiskers */}
              <line x1={cx} x2={cx} y1={yScale(s.min)} y2={yScale(s.max)} stroke="hsl(var(--muted-foreground))" />
              <line x1={cx - 10} x2={cx + 10} y1={yScale(s.min)} y2={yScale(s.min)} stroke="hsl(var(--muted-foreground))" />
              <line x1={cx - 10} x2={cx + 10} y1={yScale(s.max)} y2={yScale(s.max)} stroke="hsl(var(--muted-foreground))" />
              {/* box */}
              <rect
                x={x}
                y={yScale(s.q3)}
                width={boxW}
                height={Math.max(2, yScale(s.q1) - yScale(s.q3))}
                fill="hsl(var(--primary) / 0.2)"
                stroke="hsl(var(--primary))"
                rx={2}
              />
              {/* median */}
              <line x1={x} x2={x + boxW} y1={yScale(s.median)} y2={yScale(s.median)} stroke="hsl(var(--primary))" strokeWidth={2} />
              {/* outliers */}
              {s.outliers.map((o, j) => (
                <circle key={j} cx={cx} cy={yScale(o)} r={2.5} fill="hsl(var(--destructive))" />
              ))}
              {/* label */}
              <text x={cx} y={h - 6} fontSize={11} textAnchor="middle" fill="hsl(var(--foreground))">{s.label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export default BoxPlot;
