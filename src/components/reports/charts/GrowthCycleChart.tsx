
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { GrowthCycleDataPoint } from "@/types/hair-analysis";

interface GrowthCycleChartProps {
  data?: GrowthCycleDataPoint[];
}

export const GrowthCycleChart = ({ data = [] }: GrowthCycleChartProps) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-gray-500">No growth cycle data available.</p>
      </div>
    );
  }

  // Find the minimum and maximum values to set an appropriate domain
  const min = Math.min(...data.map(item => item.value)) - 5;
  const max = Math.max(...data.map(item => item.value)) + 5;
  const safeMin = Math.max(min, 0); // Ensure minimum is not negative
  const safeMax = Math.min(max, 100); // Ensure maximum does not exceed 100

  return (
    <div className="h-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" vertical={false} />
          <XAxis 
            dataKey="month" 
            tick={{ fill: '#666', fontSize: 11 }}
            axisLine={{ stroke: '#e0e0e0' }}
            tickLine={{ stroke: '#e0e0e0' }}
          />
          <YAxis 
            tick={{ fill: '#666', fontSize: 11 }}
            axisLine={{ stroke: '#e0e0e0' }}
            tickLine={{ stroke: '#e0e0e0' }}
            domain={[safeMin, safeMax]}
          />
          <Tooltip 
            contentStyle={{ 
              backgroundColor: '#fff', 
              borderColor: '#ddd',
              borderRadius: '4px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
            }}
            labelStyle={{ color: '#333', fontWeight: '600' }}
            itemStyle={{ color: '#3B82F6' }}
          />
          <Legend />
          <Line
            type="monotone"
            dataKey="value"
            name="Growth Health"
            stroke="#3B82F6"
            strokeWidth={3}
            dot={{ fill: '#3B82F6', r: 4, strokeWidth: 2, stroke: '#fff' }}
            activeDot={{ r: 6, fill: '#3B82F6', stroke: '#fff', strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
