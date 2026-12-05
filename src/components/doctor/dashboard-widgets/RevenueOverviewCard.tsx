import React from 'react';
import { motion } from 'framer-motion';
import { IndianRupee, TrendingUp } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip,
  PieChart, Pie, Cell
} from 'recharts';
import { cn } from '@/lib/utils';

interface DailyRevenue {
  date: string;
  amount: number;
}

interface CollectionBreakdown {
  paid: number;
  pending: number;
  overdue: number;
}

interface RevenueOverviewCardProps {
  dailyRevenue: DailyRevenue[];
  collectionBreakdown: CollectionBreakdown;
  monthlyRevenue: number;
  revenueChange: string;
  revenueChangeType: 'positive' | 'negative' | 'neutral';
}

const formatCurrency = (value: number): string => {
  if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return `₹${value.toLocaleString('en-IN')}`;
};

const DONUT_COLORS = [
  'hsl(160, 60%, 45%)',
  'hsl(38, 92%, 50%)',
  'hsl(0, 84%, 60%)',
];

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-card border border-border rounded-lg shadow-lg overflow-hidden text-xs">
      <div className="bg-primary/10 px-3 py-1.5 border-b border-border">
        <span className="font-semibold text-foreground">{label}</span>
      </div>
      <div className="px-3 py-2">
        <p className="font-semibold text-foreground">{formatCurrency(payload[0].value)}</p>
      </div>
    </div>
  );
};

export const RevenueOverviewCard: React.FC<RevenueOverviewCardProps> = ({
  dailyRevenue,
  collectionBreakdown,
  monthlyRevenue,
  revenueChange,
  revenueChangeType,
}) => {
  const barData = dailyRevenue.map(d => ({
    name: new Date(d.date).toLocaleDateString('en-US', { weekday: 'short' }),
    amount: d.amount,
  }));

  const total = collectionBreakdown.paid + collectionBreakdown.pending + collectionBreakdown.overdue;
  const donutData = [
    { name: 'Paid', value: collectionBreakdown.paid },
    { name: 'Pending', value: collectionBreakdown.pending },
    { name: 'Overdue', value: collectionBreakdown.overdue },
  ].filter(d => d.value > 0);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
    >
      <Card className="border-border/50 hover:shadow-md transition-shadow overflow-hidden">
        {/* Subtle header gradient strip */}
        <div className="h-[2px] bg-gradient-to-r from-scoring-excellent via-primary to-scoring-average" />
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <div className="w-8 h-8 rounded-lg bg-scoring-excellent/10 flex items-center justify-center">
                <IndianRupee className="w-4 h-4 text-scoring-excellent" />
              </div>
              Revenue Overview
            </CardTitle>
            <div className="text-right">
              <p className="text-lg font-bold text-foreground">{formatCurrency(monthlyRevenue)}</p>
              <span className={cn(
                'text-[10px] font-semibold flex items-center gap-0.5 justify-end',
                revenueChangeType === 'positive' && 'text-scoring-excellent',
                revenueChangeType === 'negative' && 'text-scoring-poor',
                revenueChangeType === 'neutral' && 'text-muted-foreground',
              )}>
                <TrendingUp className="w-3 h-3" />
                {revenueChange} vs last month
              </span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {/* Bar Chart — 7-day trend */}
            <div className="md:col-span-3">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2">
                Last 7 Days
              </p>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.9} />
                        <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                      </linearGradient>
                    </defs>
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}K` : v}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar
                      dataKey="amount"
                      radius={[6, 6, 0, 0]}
                      fill="url(#barGrad)"
                      maxBarSize={32}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Donut — collections breakdown */}
            <div className="md:col-span-2 flex flex-col items-center">
              <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-2 self-start">
                Collections
              </p>
              {total > 0 ? (
                <>
                  <div className="h-28 w-28 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={donutData}
                          cx="50%"
                          cy="50%"
                          innerRadius={32}
                          outerRadius={50}
                          paddingAngle={3}
                          dataKey="value"
                          strokeWidth={0}
                        >
                          {donutData.map((_, i) => (
                            <Cell key={i} fill={DONUT_COLORS[['Paid','Pending','Overdue'].indexOf(donutData[i]?.name)] || DONUT_COLORS[0]} />
                          ))}
                        </Pie>
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-sm font-bold text-foreground">
                        {total > 0 ? `${Math.round((collectionBreakdown.paid / total) * 100)}%` : '—'}
                      </span>
                      <span className="text-[9px] text-muted-foreground">Collected</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 mt-2 justify-center">
                    {[
                      { label: 'Paid', value: collectionBreakdown.paid, color: 'bg-scoring-excellent' },
                      { label: 'Pending', value: collectionBreakdown.pending, color: 'bg-scoring-average' },
                      { label: 'Overdue', value: collectionBreakdown.overdue, color: 'bg-scoring-poor' },
                    ].map(item => (
                      <div key={item.label} className="flex items-center gap-1.5 text-[10px]">
                        <span className={cn('w-2 h-2 rounded-full', item.color)} />
                        <span className="text-muted-foreground">{item.label}</span>
                        <span className="font-semibold text-foreground">{formatCurrency(item.value)}</span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center text-xs text-muted-foreground">
                  No invoice data
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
