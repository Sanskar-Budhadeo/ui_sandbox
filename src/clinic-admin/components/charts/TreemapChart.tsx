import React from 'react';
import { Treemap, ResponsiveContainer, Tooltip } from 'recharts';
import { ReportEmptyState } from '@/clinic-admin/components/reports/ReportEmptyState';

const COLORS = [
  '#059669',
  '#0f172a',
  '#0d9488',
  '#d97706',
  '#475569',
  '#047857',
  '#1e293b',
  '#0f766e',
];

export const TreemapChart: React.FC<{
  data: { name: string; size: number }[];
  height?: number;
  valueFormatter?: (n: number) => string;
}> = ({ data, height = 280, valueFormatter = (n) => `₹${(n / 1000).toFixed(0)}k` }) => {
  if (!data?.length || data.every((d) => d.size <= 0)) {
    return <ReportEmptyState title="No mix data for this period" height={height} />;
  }
  const colored = data.map((d, i) => ({ ...d, fill: COLORS[i % COLORS.length] }));
  const TreemapCell = (props: any) => {
    const { x, y, width, height: h, name, size, fill } = props;
    if (width < 24 || h < 18) {
      return <rect x={x} y={y} width={width} height={h} fill={fill} stroke="#ffffff" strokeWidth={2} rx={4} />;
    }
    return (
      <g>
        <rect x={x} y={y} width={width} height={h} fill={fill} stroke="#ffffff" strokeWidth={2} rx={6} />
        <text
          x={x + 10}
          y={y + 20}
          fill="#ffffff"
          stroke="none"
          fontSize={12}
          fontWeight={600}
        >
          {name}
        </text>
        {h > 38 && (
          <text
            x={x + 10}
            y={y + 36}
            fill="#ffffff"
            stroke="none"
            fontSize={11}
            fontWeight={500}
            opacity={0.9}
          >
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
        stroke="none"
        content={<TreemapCell />}
      >
        <Tooltip
          contentStyle={{ borderRadius: '0.75rem', borderColor: '#e7e5e4', fontSize: '12px' }}
          formatter={(v: any, _n, p: any) => [valueFormatter(Number(v)), p?.payload?.name]}
        />
      </Treemap>
    </ResponsiveContainer>
  );
};

export default TreemapChart;
