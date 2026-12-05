import React from 'react';
import { cn } from '@/lib/utils';
import { getScoringStrokeColor, getScoringLabel, getScoringTextColor } from './scoring-colors';

export interface ProgressRingProps {
  value: number;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  thickness?: 'thin' | 'medium' | 'thick';
  showValue?: boolean;
  showLabel?: boolean;
  label?: string;
  variant?: 'default' | 'scoring';
  className?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  value,
  size = 'md',
  thickness = 'medium',
  showValue = true,
  showLabel = false,
  label,
  variant = 'default',
  className
}) => {
  const sizes = {
    sm: { width: 60, center: 30, radius: 25 },
    md: { width: 80, center: 40, radius: 32 },
    lg: { width: 120, center: 60, radius: 48 },
    xl: { width: 160, center: 80, radius: 64 }
  };

  const strokeWidths = {
    thin: 2,
    medium: 4,
    thick: 6
  };

  const textSizes = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-lg',
    xl: 'text-xl'
  };

  const { width, center, radius } = sizes[size];
  const strokeWidth = strokeWidths[thickness];
  const normalizedRadius = radius - strokeWidth * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDasharray = `${circumference} ${circumference}`;
  const strokeDashoffset = circumference - (value / 100) * circumference;

  const scoreColor = variant === 'scoring' ? getScoringStrokeColor(value) : 'stroke-primary';
  const scoreLabelText = variant === 'scoring' ? getScoringLabel(value) : label;

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div className="relative">
        <svg
          height={width}
          width={width}
          className="transform -rotate-90"
        >
          {/* Background circle */}
          <circle
            stroke="currentColor"
            fill="transparent"
            strokeWidth={strokeWidth}
            r={normalizedRadius}
            cx={center}
            cy={center}
            className="text-muted/20"
          />
          {/* Progress circle */}
          <circle
            stroke="currentColor"
            fill="transparent"
            strokeWidth={strokeWidth}
            strokeDasharray={strokeDasharray}
            style={{ strokeDashoffset }}
            strokeLinecap="round"
            r={normalizedRadius}
            cx={center}
            cy={center}
            className={cn(
              'transition-all duration-1000 ease-out',
              scoreColor
            )}
          />
        </svg>
        
        {showValue && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className={cn(
              'font-bold text-foreground',
              textSizes[size]
            )}>
              {Math.round(value)}%
            </span>
          </div>
        )}
      </div>
      
      {showLabel && scoreLabelText && (
        <span className={cn(
          'font-medium text-center',
          variant === 'scoring' ? getScoringTextColor(value) : 'text-foreground',
          textSizes[size]
        )}>
          {scoreLabelText}
        </span>
      )}
    </div>
  );
};
