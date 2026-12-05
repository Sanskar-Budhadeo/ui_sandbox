import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Tooltip } from 'recharts';

interface RegionalComparisonRadarProps {
  frontal: number;
  crown: number;
  leftSide: number;
  rightSide: number;
  back: number;
  macro: number;
}

export const RegionalComparisonRadar = ({
  frontal,
  crown,
  leftSide,
  rightSide,
  back,
  macro
}: RegionalComparisonRadarProps) => {
  const data = [
    {
      region: 'Frontal',
      score: frontal,
      fullMark: 100,
    },
    {
      region: 'Crown',
      score: crown,
      fullMark: 100,
    },
    {
      region: 'Left Side',
      score: leftSide,
      fullMark: 100,
    },
    {
      region: 'Right Side',
      score: rightSide,
      fullMark: 100,
    },
    {
      region: 'Back',
      score: back,
      fullMark: 100,
    },
    {
      region: 'Macro',
      score: macro,
      fullMark: 100,
    },
  ];

  return (
    <div className="h-[350px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
          <PolarGrid stroke="hsl(var(--border))" />
          <PolarAngleAxis 
            dataKey="region" 
            tick={{ 
              fill: 'hsl(var(--foreground))', 
              fontSize: 12,
              fontWeight: 500 
            }}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{ 
              fill: 'hsl(var(--muted-foreground))', 
              fontSize: 10 
            }}
          />
          <Radar
            name="Health Score"
            dataKey="score"
            stroke="hsl(var(--primary))"
            fill="hsl(var(--primary))"
            fillOpacity={0.1}
            strokeWidth={2}
            dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }}
          />
          <Tooltip
            formatter={(value: number) => [`${value}`, 'Health Score']}
            contentStyle={{
              backgroundColor: 'hsl(var(--background))',
              borderColor: 'hsl(var(--border))',
              borderRadius: '8px',
            }}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
};