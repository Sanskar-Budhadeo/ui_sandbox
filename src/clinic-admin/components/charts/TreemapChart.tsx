import React from 'react';
import { Treemap, ResponsiveContainer, Tooltip } from 'recharts';

const COLORS = [
  'hsl(217 91% 60%)',
  'hsl(262 83% 58%)',
  'hsl(142 71% 45%)',
  'hsl(38 92% 50%)',
  'hsl(0 84% 60%)',
  'hsl(199 89% 48%)',
  'hsl(280 70% 55%)',
  'hsl(160 60% 45%)',
];

export const TreemapChart: React.FC<{
  data: { name: string; size: number }[];
  height?: number;
  valueFormatter?: (n: number) => string;
}> = ({ data, height = 280, valueFormatter = (n) => `₹${(n / 1000).toFixed(0)}k` }) => {
  const colored = data.map((d, i) => ({ ...d, fill: COLORS[i % COLORS.length] }));
  const TreemapCell = (props: any) => {
    const { x, y, width, height: h, name, size, fill } = props;
    if (width < 24 || h < 18) return <rect x={x} y={y} width={width} height={h} fill={fill} />;
    return (
      <g>
        <rect x={x} y={y} width={width} height={h} fill={fill} rx={4} />
        <text x={x + 6} y={y + 16} fill="white" fontSize={11} fontWeight={600}>
          {name}
        </text>
        {h > 36 && (
          <text x={x + 6} y={y + 30} fill="white" fontSize={10} opacity={0.85}>
            {valueFormatter(size)}
          </text>
        )}
      </g>
    );
  };
  return (
    <ResponsiveContainer width="100%" height={height}>
      <Treemap
        data={colored}
        dataKey="size"
        stroke="hsl(var(--background))"
        content={<TreemapCell />}
      >
        <Tooltip formatter={(v: any, _n, p: any) => [valueFormatter(Number(v)), p?.payload?.name]} />
      </Treemap>
    </ResponsiveContainer>
  );
};

export default TreemapChart;
