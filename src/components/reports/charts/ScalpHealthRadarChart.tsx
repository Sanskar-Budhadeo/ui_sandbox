
import { Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, ResponsiveContainer } from 'recharts';
import { ScalpHealthMetric } from '@/types/hair-analysis';

interface ScalpHealthRadarChartProps {
  data?: ScalpHealthMetric[];
}

export const ScalpHealthRadarChart = ({ data = [] }: ScalpHealthRadarChartProps) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-[300px] flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-gray-500">No scalp health metrics data available.</p>
      </div>
    );
  }

  return (
    <div className="h-[300px]">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid stroke="#ddd" />
          <PolarAngleAxis dataKey="metric" stroke="#666" tick={{ fill: '#666', fontSize: 12 }} />
          <PolarRadiusAxis angle={30} domain={[0, 100]} tickCount={6} stroke="#ccc" />
          <Radar
            name="Scalp Health"
            dataKey="value"
            stroke="#3B82F6"
            fill="#3B82F6"
            fillOpacity={0.5}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};
