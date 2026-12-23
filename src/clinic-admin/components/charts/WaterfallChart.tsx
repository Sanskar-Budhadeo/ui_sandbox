import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine, CartesianGrid } from 'recharts';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';

export type WaterfallItem = { name: string; value: number; isTotal?: boolean };

export const WaterfallChart: React.FC<{ data: WaterfallItem[]; height?: number; valueFormatter?: (n: number) => string }> = ({
  data,
  height = 280,
  valueFormatter = (n) => `₹${(n / 1000).toFixed(0)}k`,
}) => {
  if (!data?.length || data.every((d) => d.value === 0)) {
    return <ReportEmptyState title="No waterfall data for this period" height={height} />;
  }
  let running = 0;
  const rows = data.map((d) => {
    if (d.isTotal) {
      return { name: d.name, base: 0, delta: d.value, value: d.value, kind: 'total' as const };
    }
    const base = d.value >= 0 ? running : running + d.value;
    const delta = Math.abs(d.value);
    const row = { name: d.name, base, delta, value: d.value, kind: d.value >= 0 ? ('pos' as const) : ('neg' as const) };
    running += d.value;
    return row;
  });

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={rows} margin={{ top: 16, right: 12, bottom: 8, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={{ stroke: '#e7e5e4' }} />
        <YAxis tickFormatter={valueFormatter} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }}
          formatter={(_v, _n, p: any) => [valueFormatter(p.payload.value), p.payload.name]}
          labelFormatter={() => ''}
        />
        <ReferenceLine y={0} stroke="#e7e5e4" />
        <Bar dataKey="base" stackId="a" fill="transparent" maxBarSize={64} />
        <Bar dataKey="delta" stackId="a" radius={[6, 6, 4, 4]} maxBarSize={64}>
          {rows.map((r, i) => (
            <Cell
              key={i}
              fill={
                r.kind === 'total'
                  ? 'hsl(var(--primary))'
                  : r.kind === 'pos'
                  ? 'hsl(var(--scoring-good, 142 76% 36%))'
                  : 'hsl(var(--scoring-poor, 0 84% 60%))'
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
};

export default WaterfallChart;
