import React, { useMemo } from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine, CartesianGrid } from 'recharts';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';

export const ParetoChart: React.FC<{
  data: { name: string; value: number }[];
  height?: number;
  valueFormatter?: (n: number) => string;
}> = ({ data, height = 280, valueFormatter = (n) => `₹${(n / 1000).toFixed(0)}k` }) => {
  const rows = useMemo(() => {
    const sorted = [...data].sort((a, b) => b.value - a.value);
    const total = sorted.reduce((s, r) => s + r.value, 0) || 1;
    let cum = 0;
    return sorted.map((r) => {
      cum += r.value;
      return { ...r, cumPct: Math.round((cum / total) * 100) };
    });
  }, [data]);

  if (!data?.length || data.every((d) => d.value === 0)) {
    return <ReportEmptyState title="No distribution data for this period" height={height} />;
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={rows} margin={{ top: 16, right: 32, bottom: 8, left: 0 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={{ stroke: '#e7e5e4' }} interval={0} angle={-20} textAnchor="end" height={56} />
        <YAxis yAxisId="left" tickFormatter={valueFormatter} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
        <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} tickLine={false} axisLine={false} />
        <Tooltip
          contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }}
          formatter={(v: any, n: any) =>
            n === 'cumPct' ? [`${v}%`, 'Cumulative'] : [valueFormatter(Number(v)), 'Value']
          }
        />
        <ReferenceLine y={80} yAxisId="right" stroke="#94a3b8" strokeDasharray="3 3" />
        <Bar yAxisId="left" dataKey="value" fill="#059669" radius={[6, 6, 0, 0]} maxBarSize={56} />
        <Line yAxisId="right" type="monotone" dataKey="cumPct" stroke="#d97706" strokeWidth={2} dot={{ r: 3, fill: '#d97706' }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
};

export default ParetoChart;
