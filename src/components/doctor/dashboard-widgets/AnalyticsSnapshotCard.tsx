import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BarChart3, CheckCircle2 } from 'lucide-react';

interface AnalyticsSnapshotCardProps {
  sessionTypeData: { type: string; count: number }[];
  procedureStats: { total: number; completed: number; inProgress: number };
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

export const AnalyticsSnapshotCard: React.FC<AnalyticsSnapshotCardProps> = ({
  sessionTypeData,
  procedureStats,
}) => {
  const total = sessionTypeData.reduce((s, d) => s + d.count, 0);
  const hasSessionData = total > 0;
  const { total: procTotal, completed, inProgress } = procedureStats;
  const notStarted = Math.max(0, procTotal - completed - inProgress);
  const rate = procTotal > 0 ? Math.round((completed / procTotal) * 100) : 0;

  const [animatedRate, setAnimatedRate] = useState(0);
  useEffect(() => {
    if (rate === 0) { setAnimatedRate(0); return; }
    const steps = 30;
    const increment = rate / steps;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      setAnimatedRate(Math.min(Math.round(increment * step), rate));
      if (step >= steps) clearInterval(interval);
    }, 25);
    return () => clearInterval(interval);
  }, [rate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className="h-full"
    >
      <Card className="border-border/50 h-full">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <div className="w-8 h-8 rounded-lg bg-category-cosmetic/10 flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-category-cosmetic" />
            </div>
            Analytics Snapshot
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            {/* Session type donut - left side */}
            <div className="flex-1 flex flex-col items-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2 self-start">
                Session Types
              </p>
              {!hasSessionData ? (
                <div className="flex items-center justify-center h-28 text-xs text-muted-foreground">
                  No sessions yet
                </div>
              ) : (
                <>
                  <div className="h-28 w-28 relative">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sessionTypeData}
                          cx="50%"
                          cy="50%"
                          innerRadius={30}
                          outerRadius={48}
                          paddingAngle={3}
                          dataKey="count"
                          nameKey="type"
                          stroke="none"
                        >
                          {sessionTypeData.map((_, i) => (
                            <Cell key={i} fill={COLORS[i % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(value: number, name: string) => [
                            `${value} (${((value / total) * 100).toFixed(0)}%)`,
                            formatLabel(name),
                          ]}
                          contentStyle={{
                            background: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '11px',
                          }}
                        />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-lg font-bold text-foreground">{total}</span>
                      <span className="text-[9px] text-muted-foreground">Total</span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
                    {sessionTypeData.slice(0, 4).map((item, i) => (
                      <div key={item.type} className="flex items-center gap-1 text-[10px]">
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: COLORS[i % COLORS.length] }}
                        />
                        <span className="text-muted-foreground truncate max-w-[60px]">{formatLabel(item.type)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Divider */}
            <div className="w-px bg-border/40 self-stretch" />

            {/* Procedure completion - right side */}
            <div className="flex-1 flex flex-col items-center">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2 self-start">
                Procedure Completion
              </p>
              {procTotal === 0 ? (
                <div className="flex items-center justify-center h-28 text-xs text-muted-foreground">
                  No bookings
                </div>
              ) : (
                <>
                  <div className="relative w-28 h-28 flex items-center justify-center">
                    <svg width={112} height={112} className="transform -rotate-90">
                      <circle cx={56} cy={56} r={44} fill="transparent" stroke="hsl(var(--muted))" strokeWidth={8} />
                      <circle
                        cx={56} cy={56} r={44}
                        fill="transparent"
                        stroke="hsl(var(--scoring-average))"
                        strokeWidth={8}
                        strokeDasharray={2 * Math.PI * 44}
                        strokeDashoffset={2 * Math.PI * 44 - ((completed + inProgress) / procTotal) * 2 * Math.PI * 44}
                        strokeLinecap="round"
                        className="transition-all duration-1000"
                      />
                      <circle
                        cx={56} cy={56} r={44}
                        fill="transparent"
                        stroke="hsl(var(--scoring-excellent))"
                        strokeWidth={8}
                        strokeDasharray={2 * Math.PI * 44}
                        strokeDashoffset={2 * Math.PI * 44 - (completed / procTotal) * 2 * Math.PI * 44}
                        strokeLinecap="round"
                        className="transition-all duration-1000"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-lg font-bold text-foreground">{animatedRate}%</span>
                      <span className="text-[9px] text-muted-foreground">Done</span>
                    </div>
                  </div>
                  <div className="flex gap-3 text-[10px] mt-2">
                    <div className="flex items-center gap-1">
                      <div className="h-2 w-2 rounded-full bg-scoring-excellent" />
                      <span className="text-muted-foreground">{completed}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="h-2 w-2 rounded-full bg-scoring-average" />
                      <span className="text-muted-foreground">{inProgress}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="h-2 w-2 rounded-full bg-muted" />
                      <span className="text-muted-foreground">{notStarted}</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
