import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { LucideIcon, ArrowUpRight, ArrowDownRight, Minus } from 'lucide-react';
import { AreaChart, Area, ResponsiveContainer } from 'recharts';
import { cn } from '@/lib/utils';

interface InteractiveStatCardProps {
  title: string;
  value: number;
  formattedValue?: string;
  sparklineData: number[];
  trend?: string;
  trendType?: 'positive' | 'negative' | 'neutral';
  icon: LucideIcon;
  onClick?: () => void;
  color: 'primary' | 'category-medicine' | 'category-cosmetic' | 'category-skin' | 'scoring-average';
}

const colorMap: Record<string, { gradient: string; fill: string; stroke: string; bg: string; text: string; cardGradient: string; glowShadow: string; borderAccent: string }> = {
  primary: {
    gradient: 'url(#grad-primary)',
    fill: 'hsl(var(--primary) / 0.15)',
    stroke: 'hsl(var(--primary))',
    bg: 'bg-primary/10',
    text: 'text-primary',
    cardGradient: 'from-primary/5 via-transparent to-primary/10',
    glowShadow: 'hover:shadow-[0_8px_30px_-8px_hsl(var(--primary)/0.25)]',
    borderAccent: 'bg-primary',
  },
  'category-medicine': {
    gradient: 'url(#grad-medicine)',
    fill: 'hsl(262 48% 63% / 0.15)',
    stroke: 'hsl(262 48% 63%)',
    bg: 'bg-category-medicine/10',
    text: 'text-category-medicine',
    cardGradient: 'from-category-medicine/5 via-transparent to-category-medicine/10',
    glowShadow: 'hover:shadow-[0_8px_30px_-8px_hsl(262_48%_63%/0.25)]',
    borderAccent: 'bg-category-medicine',
  },
  'category-cosmetic': {
    gradient: 'url(#grad-cosmetic)',
    fill: 'hsl(217 91% 60% / 0.15)',
    stroke: 'hsl(217 91% 60%)',
    bg: 'bg-category-cosmetic/10',
    text: 'text-category-cosmetic',
    cardGradient: 'from-category-cosmetic/5 via-transparent to-category-cosmetic/10',
    glowShadow: 'hover:shadow-[0_8px_30px_-8px_hsl(217_91%_60%/0.25)]',
    borderAccent: 'bg-category-cosmetic',
  },
  'scoring-average': {
    gradient: 'url(#grad-amber)',
    fill: 'hsl(38 92% 50% / 0.15)',
    stroke: 'hsl(38 92% 50%)',
    bg: 'bg-scoring-average/10',
    text: 'text-scoring-average',
    cardGradient: 'from-scoring-average/5 via-transparent to-scoring-average/10',
    glowShadow: 'hover:shadow-[0_8px_30px_-8px_hsl(38_92%_50%/0.25)]',
    borderAccent: 'bg-scoring-average',
  },
  'category-skin': {
    gradient: 'url(#grad-skin)',
    fill: 'hsl(160 60% 45% / 0.15)',
    stroke: 'hsl(160 60% 45%)',
    bg: 'bg-category-skin/10',
    text: 'text-category-skin',
    cardGradient: 'from-category-skin/5 via-transparent to-category-skin/10',
    glowShadow: 'hover:shadow-[0_8px_30px_-8px_hsl(160_60%_45%/0.25)]',
    borderAccent: 'bg-category-skin',
  },
};

export const InteractiveStatCard: React.FC<InteractiveStatCardProps> = ({
  title,
  value,
  formattedValue,
  sparklineData,
  trend,
  trendType = 'neutral',
  icon: Icon,
  onClick,
  color,
}) => {
  const [displayValue, setDisplayValue] = useState(0);
  const colors = colorMap[color] || colorMap.primary;

  // Animated counter
  useEffect(() => {
    if (value === 0) { setDisplayValue(0); return; }
    const duration = 800;
    const steps = 30;
    const increment = value / steps;
    let current = 0;
    let step = 0;
    const interval = setInterval(() => {
      step++;
      current = Math.min(Math.round(increment * step), value);
      setDisplayValue(current);
      if (step >= steps) clearInterval(interval);
    }, duration / steps);
    return () => clearInterval(interval);
  }, [value]);

  const chartData = sparklineData.map((v, i) => ({ v, i }));
  const gradientId = `sparkGrad-${color}`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -3, transition: { duration: 0.2 } }}
      onClick={onClick}
      className="cursor-pointer group"
    >
      <div className={cn(
        'relative overflow-hidden rounded-xl border border-border/50 p-4',
        'bg-gradient-to-br', colors.cardGradient,
        'glass-surface hover:border-primary/20 transition-all duration-300',
        colors.glowShadow
      )}>
        {/* Top accent bar */}
        <div className={cn('absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r', `from-transparent via-current to-transparent`, colors.borderAccent, 'opacity-70')} />

        {/* Header row */}
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium mb-1">
              {title}
            </p>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-bold text-foreground tabular-nums">
                {formattedValue || displayValue}
              </span>
              {trend && (
                <span className={cn(
                  'text-[11px] font-semibold flex items-center gap-0.5 px-1.5 py-0.5 rounded-full',
                  trendType === 'positive' && 'text-scoring-excellent bg-scoring-excellent/10',
                  trendType === 'negative' && 'text-scoring-poor bg-scoring-poor/10',
                  trendType === 'neutral' && 'text-muted-foreground bg-muted'
                )}>
                  {trendType === 'positive' && <ArrowUpRight className="h-3 w-3" />}
                  {trendType === 'negative' && <ArrowDownRight className="h-3 w-3" />}
                  {trendType === 'neutral' && <Minus className="h-3 w-3" />}
                  {trend}
                </span>
              )}
            </div>
          </div>
          <div className={cn(
            'w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0',
            colors.bg,
            'group-hover:scale-110 transition-transform duration-300'
          )}>
            <Icon className={cn('w-4.5 h-4.5', colors.text)} />
          </div>
        </div>

        {/* Sparkline — taller */}
        {chartData.length > 1 && (
          <div className="h-12 -mx-1">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={colors.stroke} stopOpacity={0.3} />
                    <stop offset="100%" stopColor={colors.stroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={colors.stroke}
                  strokeWidth={1.5}
                  fill={`url(#${gradientId})`}
                  dot={false}
                  isAnimationActive={true}
                  animationDuration={1000}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </motion.div>
  );
};
