import React from 'react';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';

export type CohortRow = { cohort: string; size: number; values: (number | null)[] };

export const CohortHeatmap: React.FC<{
  rows: CohortRow[];
  periodLabels: string[];
  format?: (v: number) => string;
}> = ({ rows, periodLabels, format = (v) => `${Math.round(v * 100)}%` }) => {
  if (!rows?.length) {
    return <ReportEmptyState title="No cohort retention data yet" height={220} />;
  }
  const colorFor = (v: number | null) => {
    if (v === null || v === undefined) return 'hsl(var(--muted))';
    const t = Math.max(0, Math.min(1, v));
    // emerald gradient matching portal report theme
    return `hsl(161 75% ${Math.round(86 - t * 50)}%)`;
  };
  return (
    <div className="overflow-x-auto">
      <table className="text-xs border-separate border-spacing-1">
        <thead>
          <tr>
            <th className="text-left text-muted-foreground font-medium px-2">Cohort</th>
            <th className="text-right text-muted-foreground font-medium px-2">Size</th>
            {periodLabels.map((p) => (
              <th key={p} className="text-center text-muted-foreground font-medium px-2">{p}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.cohort}>
              <td className="px-2 py-1 font-medium whitespace-nowrap">{r.cohort}</td>
              <td className="px-2 py-1 text-right text-muted-foreground">{r.size}</td>
              {r.values.map((v, i) => (
                <td
                  key={i}
                  className="px-2 py-1 text-center text-white rounded min-w-[52px]"
                  style={{ background: colorFor(v), color: v && v > 0.4 ? 'white' : 'hsl(var(--foreground))' }}
                >
                  {v === null || v === undefined ? '—' : format(v)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default CohortHeatmap;
