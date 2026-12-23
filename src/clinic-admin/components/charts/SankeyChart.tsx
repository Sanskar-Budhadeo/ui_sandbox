import React from 'react';
import { Sankey, Tooltip, ResponsiveContainer, Rectangle, Layer } from 'recharts';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';

export type SankeyData = {
  nodes: { name: string }[];
  links: { source: number; target: number; value: number }[];
};

const COLORS = [
  '#059669',
  '#0f172a',
  '#0d9488',
  '#d97706',
  '#475569',
  '#047857',
];

const SankeyNode = ({ x, y, width, height, index, payload }: any) => (
  <Layer>
    <Rectangle x={x} y={y} width={width} height={height} fill={COLORS[index % COLORS.length]} fillOpacity={0.9} />
    <text x={x + width + 6} y={y + height / 2 + 4} fontSize={11} fill="#334155" stroke="none">
      {payload.name}
    </text>
  </Layer>
);

export const SankeyChart: React.FC<{
  data: SankeyData;
  height?: number;
  valueFormatter?: (n: number) => string;
}> = ({ data, height = 360, valueFormatter = (n) => `₹${(n / 1000).toFixed(0)}k` }) => {
  if (!data?.nodes?.length || !data?.links?.length) {
    return <ReportEmptyState title="No flow data available" height={height} />;
  }
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Sankey
        data={data}
        nodePadding={24}
        margin={{ top: 8, right: 80, bottom: 8, left: 8 }}
        link={{ stroke: 'hsl(var(--muted-foreground))', strokeOpacity: 0.2 }}
        node={<SankeyNode />}
      >
        <Tooltip formatter={(v: any) => valueFormatter(Number(v))} />
      </Sankey>
    </ResponsiveContainer>
  );
};

export default SankeyChart;
