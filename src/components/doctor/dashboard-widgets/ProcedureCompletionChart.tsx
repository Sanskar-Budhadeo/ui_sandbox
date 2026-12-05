import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CheckCircle2 } from 'lucide-react';

interface ProcedureCompletionChartProps {
  total: number;
  completed: number;
  inProgress: number;
}

export const ProcedureCompletionChart: React.FC<ProcedureCompletionChartProps> = ({
  total,
  completed,
  inProgress,
}) => {
  const notStarted = Math.max(0, total - completed - inProgress);
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  const [animatedRate, setAnimatedRate] = useState(0);
  useEffect(() => {
    if (rate === 0) { setAnimatedRate(0); return; }
    const duration = 1000;
    const steps = 40;
    const increment = rate / steps;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      setAnimatedRate(Math.min(Math.round(increment * step), rate));
      if (step >= steps) clearInterval(interval);
    }, duration / steps);
    return () => clearInterval(interval);
  }, [rate]);

  const radius = 70;
  const stroke = 10;
  const normalizedRadius = radius - stroke;
  const circumference = 2 * Math.PI * normalizedRadius;
  const completedOffset = circumference - (completed / Math.max(total, 1)) * circumference;
  const inProgressOffset = circumference - (inProgress / Math.max(total, 1)) * circumference;

  return (
    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
      <Card className="border-border/40 h-full">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />
            Procedure Completion
          </CardTitle>
          <p className="text-xs text-muted-foreground">Active treatment bookings</p>
        </CardHeader>
        <CardContent>
          {total === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm text-muted-foreground">
              No procedure bookings
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <div className="relative">
                <svg width={radius * 2} height={radius * 2} className="transform -rotate-90">
                  <defs>
                    <linearGradient id="completedGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="hsl(var(--scoring-excellent))" />
                      <stop offset="100%" stopColor="hsl(var(--scoring-good))" />
                    </linearGradient>
                    <linearGradient id="inProgressGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="hsl(var(--scoring-average))" />
                      <stop offset="100%" stopColor="hsl(38 92% 60%)" />
                    </linearGradient>
                  </defs>
                  {/* Background */}
                  <circle
                    cx={radius}
                    cy={radius}
                    r={normalizedRadius}
                    fill="transparent"
                    stroke="hsl(var(--muted))"
                    strokeWidth={stroke}
                  />
                  {/* In-progress arc */}
                  <circle
                    cx={radius}
                    cy={radius}
                    r={normalizedRadius}
                    fill="transparent"
                    stroke="url(#inProgressGrad)"
                    strokeWidth={stroke}
                    strokeDasharray={circumference}
                    strokeDashoffset={inProgressOffset}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                  {/* Completed arc */}
                  <circle
                    cx={radius}
                    cy={radius}
                    r={normalizedRadius}
                    fill="transparent"
                    stroke="url(#completedGrad)"
                    strokeWidth={stroke}
                    strokeDasharray={circumference}
                    strokeDashoffset={completedOffset}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <motion.span
                    key={rate}
                    initial={{ scale: 0.5, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                    className="text-2xl font-bold text-foreground"
                  >
                    {animatedRate}%
                  </motion.span>
                  <span className="text-[10px] text-muted-foreground">Complete</span>
                </div>
              </div>
              <div className="flex gap-4 text-xs">
                <div className="flex items-center gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-scoring-excellent" />
                  <span className="text-muted-foreground">Done ({completed})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-scoring-average" />
                  <span className="text-muted-foreground">Active ({inProgress})</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-2.5 w-2.5 rounded-full bg-muted" />
                  <span className="text-muted-foreground">Pending ({notStarted})</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
