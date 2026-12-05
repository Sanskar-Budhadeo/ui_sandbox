import React from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SessionTypeDistributionChartProps {
  data: { type: string; count: number }[];
}

const COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--category-medicine))',
  'hsl(var(--category-cosmetic))',
  'hsl(var(--scoring-average))',
  'hsl(var(--scoring-excellent))',
  'hsl(var(--scoring-poor))',
];

const formatLabel = (type: string) =>
  type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const SessionTypeDistributionChart: React.FC<SessionTypeDistributionChartProps> = ({ data }) => {
  const total = data.reduce((s, d) => s + d.count, 0);
  const hasData = total > 0;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
      <Card className="border-border/40 h-full">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-4 w-4 text-primary" />
            Session Type Distribution
          </CardTitle>
          <p className="text-xs text-muted-foreground">This month's breakdown</p>
        </CardHeader>
        <CardContent>
          {!hasData ? (
            <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
              No sessions this month
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="h-48 w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={80}
                      paddingAngle={3}
                      dataKey="count"
                      nameKey="type"
                      stroke="none"
                    >
                      {data.map((_, i) => (
                        <Cell key={i} fill={COLORS[i % COLORS.length]} className="transition-opacity hover:opacity-80" />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value: number, name: string) => [
                        `${value} (${total > 0 ? ((value / total) * 100).toFixed(0) : 0}%)`,
                        formatLabel(name),
                      ]}
                      contentStyle={{
                        background: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center stat */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-foreground">{total}</span>
                  <span className="text-[10px] text-muted-foreground">Total</span>
                </div>
              </div>
              {/* Custom legend */}
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 justify-center">
                {data.map((item, i) => (
                  <div key={item.type} className="flex items-center gap-1.5 text-xs">
                    <span
                      className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                      style={{ backgroundColor: COLORS[i % COLORS.length] }}
                    />
                    <span className="text-muted-foreground">{formatLabel(item.type)}</span>
                    <span className="font-semibold text-foreground">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
