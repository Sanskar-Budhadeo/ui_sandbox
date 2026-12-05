
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer } from 'recharts';

interface RadarAnalysisChartProps {
  chartData: Array<{
    metric: string;
    value: number;
    fullMark: number;
  }>;
}

export const RadarAnalysisChart = ({ chartData }: RadarAnalysisChartProps) => {
  return (
    <div className="bg-card rounded-lg shadow-sm p-2 sm:p-3 h-[240px] lg:h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart 
          cx="50%" 
          cy="50%" 
          outerRadius="65%" 
          data={chartData}
          margin={{ top: 30, right: 30, bottom: 30, left: 30 }}
        >
          <PolarGrid 
            stroke="hsl(var(--border))"
            strokeWidth={1}
            radialLines={true}
          />
          <PolarAngleAxis
            dataKey="metric"
            tick={{ 
              fill: 'hsl(var(--muted-foreground))',
              fontSize: 10,
              textAnchor: 'middle',
              fontWeight: 500,
              dy: 4
            }}
            tickFormatter={(value) => {
              // Ensure consistent 2-line wrapping by replacing \n with proper line breaks
              return value.toString().replace(/\n/g, '\n');
            }}
            className="text-xs font-medium"
            axisLineType="polygon"
          />
          <PolarRadiusAxis domain={[0, chartData[0]?.fullMark || 100]} tick={false} axisLine={false} />
          <Radar
            name="Analysis"
            dataKey="value"
            stroke="hsl(var(--primary))"
            fill="hsl(var(--primary))"
            fillOpacity={0.15}
            strokeWidth={2.5}
            dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};
