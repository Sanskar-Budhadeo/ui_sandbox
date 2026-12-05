import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

interface MobileProgressCardProps {
  label: string;
  value: number;
  maxValue?: number;
  displayValue?: string;
  icon?: React.ReactNode;
  trend?: 'up' | 'down' | 'neutral';
  trendLabel?: string;
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  variant?: 'circular' | 'linear';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const colorClasses = {
  primary: 'text-primary',
  success: 'text-scoring-excellent',
  warning: 'text-scoring-average',
  danger: 'text-scoring-poor',
  info: 'text-blue-500'
};

const bgColorClasses = {
  primary: 'bg-primary',
  success: 'bg-scoring-excellent',
  warning: 'bg-scoring-average',
  danger: 'bg-scoring-poor',
  info: 'bg-blue-500'
};

const sizeClasses = {
  sm: { ring: 48, stroke: 4, font: 'text-sm' },
  md: { ring: 64, stroke: 5, font: 'text-lg' },
  lg: { ring: 80, stroke: 6, font: 'text-xl' }
};

export const MobileProgressCard: React.FC<MobileProgressCardProps> = ({
  label,
  value,
  maxValue = 100,
  displayValue,
  icon,
  trend,
  trendLabel,
  color = 'primary',
  variant = 'circular',
  size = 'md',
  className
}) => {
  const percentage = Math.min((value / maxValue) * 100, 100);
  const sizeConfig = sizeClasses[size];
  const circumference = 2 * Math.PI * ((sizeConfig.ring - sizeConfig.stroke) / 2);
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const TrendIcon = trend === 'up' ? TrendingUp : trend === 'down' ? TrendingDown : Minus;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "bg-card rounded-2xl p-4 border border-border/40 shadow-sm",
        className
      )}
    >
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs text-muted-foreground font-medium">{label}</p>
        {icon && (
          <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center", `${bgColorClasses[color]}/10`)}>
            {icon}
          </div>
        )}
      </div>

      {variant === 'circular' ? (
        <div className="flex items-center gap-4">
          <div className="relative" style={{ width: sizeConfig.ring, height: sizeConfig.ring }}>
            {/* Background circle */}
            <svg
              className="transform -rotate-90"
              width={sizeConfig.ring}
              height={sizeConfig.ring}
            >
              <circle
                cx={sizeConfig.ring / 2}
                cy={sizeConfig.ring / 2}
                r={(sizeConfig.ring - sizeConfig.stroke) / 2}
                fill="none"
                stroke="currentColor"
                strokeWidth={sizeConfig.stroke}
                className="text-muted/30"
              />
              <motion.circle
                cx={sizeConfig.ring / 2}
                cy={sizeConfig.ring / 2}
                r={(sizeConfig.ring - sizeConfig.stroke) / 2}
                fill="none"
                stroke="currentColor"
                strokeWidth={sizeConfig.stroke}
                strokeLinecap="round"
                className={colorClasses[color]}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset }}
                transition={{ duration: 1, ease: "easeOut" }}
                style={{
                  strokeDasharray: circumference
                }}
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className={cn("font-bold", colorClasses[color], sizeConfig.font)}>
                {displayValue || value}
              </span>
            </div>
          </div>
          
          {trend && (
            <div className="flex-1">
              <div className={cn(
                "flex items-center gap-1 text-xs",
                trend === 'up' && "text-scoring-excellent",
                trend === 'down' && "text-scoring-poor",
                trend === 'neutral' && "text-muted-foreground"
              )}>
                <TrendIcon className="w-3 h-3" />
                {trendLabel && <span>{trendLabel}</span>}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-baseline justify-between">
            <span className={cn("font-bold", colorClasses[color], sizeConfig.font)}>
              {displayValue || value}
            </span>
            {trend && (
              <div className={cn(
                "flex items-center gap-1 text-xs",
                trend === 'up' && "text-scoring-excellent",
                trend === 'down' && "text-scoring-poor",
                trend === 'neutral' && "text-muted-foreground"
              )}>
                <TrendIcon className="w-3 h-3" />
                {trendLabel}
              </div>
            )}
          </div>
          <div className="h-2 bg-muted/30 rounded-full overflow-hidden">
            <motion.div
              className={cn("h-full rounded-full", bgColorClasses[color])}
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 1, ease: "easeOut" }}
            />
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default MobileProgressCard;
