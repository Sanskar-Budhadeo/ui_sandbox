import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp } from "lucide-react";
import { GrowthCycleDataPoint } from "@/types/hair-analysis";

interface HairGrowthLineChartProps {
  data?: GrowthCycleDataPoint[];
  currentGrowthRate?: number;
}

export const HairGrowthLineChart = ({ 
  data = [], 
  currentGrowthRate = 0 
}: HairGrowthLineChartProps) => {
  // Generate mock data if none provided
  const chartData = data.length > 0 ? data : [
    { month: 'Jan', value: currentGrowthRate * 0.9 },
    { month: 'Feb', value: currentGrowthRate * 0.95 },
    { month: 'Mar', value: currentGrowthRate * 1.1 },
    { month: 'Apr', value: currentGrowthRate * 1.05 },
    { month: 'May', value: currentGrowthRate * 1.15 },
    { month: 'Jun', value: currentGrowthRate },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-scoring-good" />
          Growth Rate Trend
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="month" 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                label={{ value: 'Growth Rate (cm/month)', angle: -90, position: 'insideLeft' }}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--foreground))'
                }}
                formatter={(value: number) => [`${value.toFixed(1)} cm/month`, 'Growth Rate']}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="hsl(var(--scoring-good))"
                strokeWidth={3}
                dot={{ fill: 'hsl(var(--scoring-good))', strokeWidth: 2, r: 4 }}
                activeDot={{ r: 6, stroke: 'hsl(var(--scoring-good))', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 text-sm text-muted-foreground">
          <p>Tracking hair growth rate over the past 6 months shows overall health trends.</p>
        </div>
      </CardContent>
    </Card>
  );
};