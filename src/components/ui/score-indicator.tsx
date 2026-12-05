
import React from 'react';
import { cn } from '@/lib/utils';
import { getScoreLevel, getScoreTheme } from '@/lib/scoring';

export interface ScoreIndicatorProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'badge' | 'bar' | 'circle';
  showLabel?: boolean;
  className?: string;
}

const sizeClasses = {
  sm: {
    badge: 'text-xs px-2 py-1',
    bar: 'h-2',
    circle: 'w-8 h-8 text-xs'
  },
  md: {
    badge: 'text-sm px-3 py-1.5',
    bar: 'h-3',
    circle: 'w-12 h-12 text-sm'
  },
  lg: {
    badge: 'text-base px-4 py-2',
    bar: 'h-4',
    circle: 'w-16 h-16 text-lg'
  }
};

export const ScoreIndicator: React.FC<ScoreIndicatorProps> = ({
  score,
  size = 'md',
  variant = 'badge',
  showLabel = true,
  className
}) => {
  const theme = getScoreTheme(score);
  const level = getScoreLevel(score);

  if (variant === 'badge') {
    return (
      <div className={cn(
        'inline-flex items-center rounded-full font-medium transition-all duration-200',
        sizeClasses[size].badge,
        theme.textColor === 'text-scoring-excellent' && 'bg-scoring-excellent text-white',
        theme.textColor === 'text-scoring-good' && 'bg-scoring-good text-white',
        theme.textColor === 'text-scoring-average' && 'bg-scoring-average text-white',
        theme.textColor === 'text-scoring-poor' && 'bg-scoring-poor text-white',
        theme.textColor === 'text-scoring-critical' && 'bg-scoring-critical text-white',
        theme.textColor === 'text-scoring-neutral' && 'bg-scoring-neutral text-white',
        className
      )}>
        {showLabel ? `${score}% ${theme.label}` : `${score}%`}
      </div>
    );
  }

  if (variant === 'bar') {
    return (
      <div className={cn('w-full bg-gray-200 rounded-full overflow-hidden', className)}>
        <div 
          className={cn(
            'transition-all duration-500 ease-out rounded-full',
            sizeClasses[size].bar,
            theme.textColor === 'text-scoring-excellent' && 'bg-scoring-excellent',
            theme.textColor === 'text-scoring-good' && 'bg-scoring-good',
            theme.textColor === 'text-scoring-average' && 'bg-scoring-average',
            theme.textColor === 'text-scoring-poor' && 'bg-scoring-poor',
            theme.textColor === 'text-scoring-critical' && 'bg-scoring-critical',
            theme.textColor === 'text-scoring-neutral' && 'bg-scoring-neutral'
          )}
          style={{ width: `${Math.min(score, 100)}%` }}
        />
      </div>
    );
  }

  if (variant === 'circle') {
    return (
      <div className={cn(
        'relative flex items-center justify-center rounded-full font-semibold border-4 transition-all duration-200',
        sizeClasses[size].circle,
        theme.textColor === 'text-scoring-excellent' && 'border-scoring-excellent text-scoring-excellent bg-scoring-excellent/10',
        theme.textColor === 'text-scoring-good' && 'border-scoring-good text-scoring-good bg-scoring-good/10',
        theme.textColor === 'text-scoring-average' && 'border-scoring-average text-scoring-average bg-scoring-average/10',
        theme.textColor === 'text-scoring-poor' && 'border-scoring-poor text-scoring-poor bg-scoring-poor/10',
        theme.textColor === 'text-scoring-critical' && 'border-scoring-critical text-scoring-critical bg-scoring-critical/10',
        theme.textColor === 'text-scoring-neutral' && 'border-scoring-neutral text-scoring-neutral bg-scoring-neutral/10',
        className
      )}>
        <span>{score}</span>
      </div>
    );
  }

  return null;
};
