import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, ResponsiveContainer, Tooltip } from 'recharts';
import { Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RiskRadarChartProps {
  malignancyRisk?: number; // 0-100
  infectionRisk?: number;  // 0-100
  progressionRisk?: number; // 0-100
  pihRisk?: number; // 0-100
  functionalImpact?: number; // 0-100
  className?: string;
}

// Helper to convert text risk to number
const riskToNumber = (risk?: string): number => {
  switch (risk) {
    case 'very_high': return 95;
    case 'high': return 75;
    case 'moderate': return 50;
    case 'low': return 25;
    case 'minimal': return 10;
    case 'severe': return 80;
    case 'rapid': return 80;
    case 'slow': return 30;
    case 'stable': return 10;
    default: return 0;
  }
};

export const RiskRadarChart: React.FC<RiskRadarChartProps> = ({
  malignancyRisk = 0,
  infectionRisk = 0,
  progressionRisk = 0,
  pihRisk = 0,
  functionalImpact = 0,
  className
}) => {
  const data = [
    { risk: 'Malignancy', value: malignancyRisk, fullMark: 100 },
    { risk: 'Infection', value: infectionRisk, fullMark: 100 },
    { risk: 'Progression', value: progressionRisk, fullMark: 100 },
    { risk: 'PIH Risk', value: pihRisk, fullMark: 100 },
    { risk: 'Functional', value: functionalImpact, fullMark: 100 },
  ];

  // Calculate overall risk level
  const avgRisk = (malignancyRisk + infectionRisk + progressionRisk + pihRisk + functionalImpact) / 5;
  const getRiskLevel = (avg: number) => {
    if (avg >= 70) return { label: 'High Risk', color: 'text-scoring-poor' };
    if (avg >= 40) return { label: 'Moderate Risk', color: 'text-scoring-average' };
    return { label: 'Low Risk', color: 'text-scoring-excellent' };
  };
  const riskLevel = getRiskLevel(avgRisk);

  // Custom tooltip
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white dark:bg-card border border-border rounded-lg shadow-lg p-2">
          <p className="text-sm font-semibold text-foreground">{data.risk}</p>
          <p className="text-xs text-muted-foreground">
            Risk Level: <span className="font-bold">{data.value}%</span>
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <Card className={cn('shadow-md', className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-category-skin" />
            Risk Assessment
          </div>
          <span className={cn('text-sm font-bold', riskLevel.color)}>
            {riskLevel.label}
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="pb-4">
        <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data}>
              <PolarGrid 
                stroke="hsl(var(--border))" 
                strokeOpacity={0.5}
              />
              <PolarAngleAxis 
                dataKey="risk" 
                tick={{ 
                  fill: 'hsl(var(--muted-foreground))', 
                  fontSize: 10,
                  fontWeight: 500
                }}
              />
              <PolarRadiusAxis 
                angle={90} 
                domain={[0, 100]} 
                tick={{ fontSize: 8 }}
                tickCount={4}
                stroke="hsl(var(--border))"
              />
              <Radar
                name="Risk"
                dataKey="value"
                stroke="hsl(var(--category-skin))"
                fill="hsl(var(--category-skin))"
                fillOpacity={0.3}
                strokeWidth={2}
              />
              <Tooltip content={<CustomTooltip />} />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Risk Legend */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-1 mt-2">
          {data.map((item, idx) => (
            <div key={idx} className="text-center">
              <p className="text-xs font-semibold text-foreground">{item.value}%</p>
              <p className="text-[10px] text-muted-foreground truncate">{item.risk}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};

// Helper export for converting string risks to numbers
export { riskToNumber };
