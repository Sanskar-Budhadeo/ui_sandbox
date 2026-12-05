import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

export interface AnalyticsChartProps {
  title: string;
  description?: string;
  data: any[];
  type?: 'line' | 'bar';
  dataKeys: {
    key: string;
    color: string;
    name: string;
  }[];
  xAxisKey: string;
  /** Optional unit label shown on the Y-axis (e.g. "Units", "₹") */
  yAxisLabel?: string;
}

const truncateLabel = (label: string, maxLen = 12) =>
  label.length > maxLen ? `${label.slice(0, maxLen)}…` : label;

export const AnalyticsChart = ({
  title,
  description,
  data,
  type = 'line',
  dataKeys,
  xAxisKey,
  yAxisLabel,
}: AnalyticsChartProps) => {
  return (
    <Card className="card-elevated">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={300}>
          {type === 'line' ? (
            <LineChart data={data} margin={{ top: 8, right: 16, left: yAxisLabel ? 36 : 16, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey={xAxisKey}
                className="text-xs"
                stroke="hsl(var(--muted-foreground))"
                interval={0}
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => truncateLabel(String(v))}
                angle={-30}
                textAnchor="end"
                height={48}
              />
              <YAxis
                className="text-xs"
                stroke="hsl(var(--muted-foreground))"
                tick={{ fontSize: 11 }}
                width={yAxisLabel ? 55 : 40}
                tickFormatter={(v) => typeof v === 'number' && v >= 1000 ? (v >= 100000 ? `${(v/100000).toFixed(1)}L` : `${(v/1000).toFixed(0)}k`) : v}
                label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: 'insideLeft', offset: 10, style: { textAnchor: 'middle', fontSize: 11, fill: 'hsl(var(--muted-foreground))' } } : undefined}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(val: any, name: string, props: any) => [
                  typeof val === 'number' ? val.toLocaleString('en-IN') : val,
                  props.payload?.[xAxisKey] ? `${String(props.payload[xAxisKey])} — ${name}` : name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {dataKeys.map((dk) => (
                <Line
                  key={dk.key}
                  type="monotone"
                  dataKey={dk.key}
                  stroke={dk.color}
                  name={dk.name}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              ))}
            </LineChart>
          ) : (
            <BarChart data={data} margin={{ top: 8, right: 16, left: yAxisLabel ? 36 : 16, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
              <XAxis
                dataKey={xAxisKey}
                className="text-xs"
                stroke="hsl(var(--muted-foreground))"
                interval={0}
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => truncateLabel(String(v))}
                angle={-30}
                textAnchor="end"
                height={48}
              />
              <YAxis
                className="text-xs"
                stroke="hsl(var(--muted-foreground))"
                tick={{ fontSize: 11 }}
                width={yAxisLabel ? 55 : 40}
                tickFormatter={(v) => typeof v === 'number' && v >= 1000 ? (v >= 100000 ? `${(v/100000).toFixed(1)}L` : `${(v/1000).toFixed(0)}k`) : v}
                label={yAxisLabel ? { value: yAxisLabel, angle: -90, position: 'insideLeft', offset: 10, style: { textAnchor: 'middle', fontSize: 11, fill: 'hsl(var(--muted-foreground))' } } : undefined}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(val: any, name: string, props: any) => [
                  typeof val === 'number' ? val.toLocaleString('en-IN') : val,
                  props.payload?.[xAxisKey] ? `${String(props.payload[xAxisKey])} — ${name}` : name,
                ]}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              {dataKeys.map((dk) => (
                <Bar
                  key={dk.key}
                  dataKey={dk.key}
                  fill={dk.color}
                  name={dk.name}
                  radius={[3, 3, 0, 0]}
                />
              ))}
            </BarChart>
          )}
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
};

export default AnalyticsChart;
