import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Beaker } from "lucide-react";

interface ChemicalCompositionData {
  protein?: number;
  moisture?: number;
  lipids?: number;
  minerals?: number;
}

interface ChemicalCompositionChartProps {
  data?: ChemicalCompositionData;
}

export const ChemicalCompositionChart = ({ data = {} }: ChemicalCompositionChartProps) => {
  const chartData = [
    { name: 'Protein', value: data.protein || 65, color: 'hsl(var(--scoring-excellent))' },
    { name: 'Moisture', value: data.moisture || 15, color: 'hsl(var(--scoring-good))' },
    { name: 'Lipids', value: data.lipids || 12, color: 'hsl(var(--scoring-average))' },
    { name: 'Minerals', value: data.minerals || 8, color: 'hsl(var(--scoring-poor))' },
  ];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <Beaker className="w-5 h-5 text-category-medicine" />
          Chemical Composition
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="name" 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
              />
              <YAxis 
                stroke="hsl(var(--muted-foreground))"
                fontSize={12}
                label={{ value: 'Percentage (%)', angle: -90, position: 'insideLeft' }}
              />
              <Tooltip 
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--foreground))'
                }}
                formatter={(value: number) => [`${value}%`, 'Composition']}
              />
              <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                {chartData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {chartData.map((item, index) => (
              <div key={index} className="text-center">
                <div className="w-4 h-4 rounded mx-auto mb-1" style={{ backgroundColor: item.color }}></div>
                <p className="text-sm font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">{item.value}%</p>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};