import React from 'react';
import { cn } from '@/lib/utils';
import { getScoringTextColor, getScoringBgColor, getScoringBorderColor, getScoringLabel } from '@/components/ui/scoring-colors';

interface SeverityIndicatorProps {
  score: number;
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showLabel?: boolean;
  variant?: 'pill' | 'dot' | 'badge';
  className?: string;
}

export const SeverityIndicator: React.FC<SeverityIndicatorProps> = ({
  score,
  label,
  size = 'md',
  showLabel = true,
  variant = 'pill',
  className
}) => {
  const textColor = getScoringTextColor(score);
  const bgColor = getScoringBgColor(score);
  const borderColor = getScoringBorderColor(score);
  const defaultLabel = getScoringLabel(score);

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-1.5',
    xl: 'text-lg px-5 py-2'
  };

  const dotSizes = {
    sm: 'w-2 h-2',
    md: 'w-3 h-3',
    lg: 'w-4 h-4',
    xl: 'w-5 h-5'
  };

  if (variant === 'dot') {
    return (
      <div className={cn('inline-flex items-center gap-2', className)}>
        <div className={cn('rounded-full', bgColor, dotSizes[size])} />
        {showLabel && (
          <span className={cn('font-medium', textColor, 'text-sm')}>
            {label || defaultLabel}
          </span>
        )}
      </div>
    );
  }

  if (variant === 'badge') {
    return (
      <span className={cn(
        'inline-flex items-center gap-1.5 rounded-full border font-semibold',
        `${bgColor}/15`,
        textColor,
        `${borderColor}/30`,
        sizeClasses[size],
        className
      )}>
        <span className={cn('w-1.5 h-1.5 rounded-full', bgColor)} />
        {label || defaultLabel}
      </span>
    );
  }

  // Default: pill
  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <div className={cn(
        'rounded-full border-2 font-semibold transition-all',
        `${bgColor}/10`,
        borderColor,
        textColor,
        sizeClasses[size],
        'print:border print:bg-white'
      )}>
        {score}
        {size !== 'sm' && <span className="text-xs opacity-75 ml-1">/ 100</span>}
      </div>
      {showLabel && (
        <span className={cn('font-medium', textColor, 'print:text-foreground')}>
          {label || defaultLabel}
        </span>
      )}
    </div>
  );
};

interface ScoreProgressBarProps {
  score: number;
  label: string;
  showScore?: boolean;
  height?: 'sm' | 'md' | 'lg';
}

export const ScoreProgressBar: React.FC<ScoreProgressBarProps> = ({
  score,
  label,
  showScore = true,
  height = 'md'
}) => {
  const bgColor = getScoringBgColor(score);
  const textColor = getScoringTextColor(score);

  const heightClasses = {
    sm: 'h-2',
    md: 'h-3',
    lg: 'h-4'
  };

  return (
    <div className="space-y-1">
      <div className="flex justify-between items-center">
        <span className="text-sm font-medium text-foreground">{label}</span>
        {showScore && (
          <span className={cn('text-sm font-bold', textColor)}>{score}</span>
        )}
      </div>
      <div className={cn('w-full bg-muted rounded-full overflow-hidden', heightClasses[height])}>
        <div
          className={cn(
            'h-full transition-all duration-500 rounded-full',
            bgColor,
            'print:bg-foreground/60'
          )}
          style={{ width: `${Math.min(score, 100)}%` }}
        />
      </div>
    </div>
  );
};
