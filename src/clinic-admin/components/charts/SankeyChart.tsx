import React from 'react';
import { Sankey, Tooltip, ResponsiveContainer, Rectangle, Layer } from 'recharts';

export type SankeyData = {
  nodes: { name: string }[];
  links: { source: number; target: number; value: number }[];
};

const COLORS = [
  'hsl(217 91% 60%)',
  'hsl(262 83% 58%)',
  'hsl(142 71% 45%)',
  'hsl(38 92% 50%)',
  'hsl(0 84% 60%)',
  'hsl(199 89% 48%)',
];

const SankeyNode = ({ x, y, width, height, index, payload }: any) => (
  <Layer>
    <Rectangle x={x} y={y} width={width} height={height} fill={COLORS[index % COLORS.length]} fillOpacity={0.9} />
    <text x={x + width + 6} y={y + height / 2 + 4} fontSize={11} fill="hsl(var(--foreground))">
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
    return <div className="text-sm text-muted-foreground p-4 text-center">No flow data available</div>;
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
