import React from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, ReferenceLine } from 'recharts';

export type WaterfallItem = { name: string; value: number; isTotal?: boolean };

export const WaterfallChart: React.FC<{ data: WaterfallItem[]; height?: number; valueFormatter?: (n: number) => string }> = ({
  data,
  height = 280,
  valueFormatter = (n) => `₹${(n / 1000).toFixed(0)}k`,
}) => {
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
        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
        <YAxis tickFormatter={valueFormatter} tick={{ fontSize: 11 }} />
        <Tooltip
          formatter={(_v, _n, p: any) => [valueFormatter(p.payload.value), p.payload.name]}
          labelFormatter={() => ''}
        />
        <ReferenceLine y={0} stroke="hsl(var(--border))" />
        <Bar dataKey="base" stackId="a" fill="transparent" />
        <Bar dataKey="delta" stackId="a" radius={[4, 4, 0, 0]}>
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
