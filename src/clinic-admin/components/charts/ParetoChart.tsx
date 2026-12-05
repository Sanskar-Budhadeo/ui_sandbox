import React, { useMemo } from 'react';
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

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

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={rows} margin={{ top: 16, right: 32, bottom: 8, left: 0 }}>
        <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={56} />
        <YAxis yAxisId="left" tickFormatter={valueFormatter} tick={{ fontSize: 11 }} />
        <YAxis yAxisId="right" orientation="right" tickFormatter={(v) => `${v}%`} domain={[0, 100]} tick={{ fontSize: 11 }} />
        <Tooltip
          formatter={(v: any, n: any) =>
            n === 'cumPct' ? [`${v}%`, 'Cumulative'] : [valueFormatter(Number(v)), 'Value']
          }
        />
        <ReferenceLine y={80} yAxisId="right" stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
        <Bar yAxisId="left" dataKey="value" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
        <Line yAxisId="right" type="monotone" dataKey="cumPct" stroke="hsl(var(--scoring-average, 38 92% 50%))" strokeWidth={2} dot={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
};

export default ParetoChart;
