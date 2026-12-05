import React from 'react';
import { cn } from '@/lib/utils';

interface SeverityIndicatorProps {
  score: number; // 0-100 scale
  label?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showLabel?: boolean;
  className?: string;
}

export const SeverityIndicator: React.FC<SeverityIndicatorProps> = ({
  score,
  label,
  size = 'md',
  showLabel = true,
  className
}) => {
  const getSeverityLevel = (score: number): string => {
    if (score >= 85) return 'Excellent';
    if (score >= 70) return 'Good';
    if (score >= 50) return 'Fair';
    if (score >= 30) return 'Poor';
    return 'Critical';
  };

  const getSeverityColor = (score: number) => {
    if (score >= 85) return {
      bg: 'bg-green-50',
      border: 'border-green-500',
      text: 'text-green-700',
      ring: 'ring-green-500/20'
    };
    if (score >= 70) return {
      bg: 'bg-blue-50',
      border: 'border-blue-500',
      text: 'text-blue-700',
      ring: 'ring-blue-500/20'
    };
    if (score >= 50) return {
      bg: 'bg-yellow-50',
      border: 'border-yellow-500',
      text: 'text-yellow-700',
      ring: 'ring-yellow-500/20'
    };
    if (score >= 30) return {
      bg: 'bg-orange-50',
      border: 'border-orange-500',
      text: 'text-orange-700',
      ring: 'ring-orange-500/20'
    };
    return {
      bg: 'bg-red-50',
      border: 'border-red-500',
      text: 'text-red-700',
      ring: 'ring-red-500/20'
    };
  };

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-2',
    xl: 'text-xl px-6 py-3'
  };

  const colors = getSeverityColor(score);
  const level = getSeverityLevel(score);

  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <div className={cn(
        'rounded-full border-2 font-semibold transition-all',
        colors.bg,
        colors.border,
        colors.text,
        sizeClasses[size],
        'print:border print:bg-white'
      )}>
        {score}
        {size !== 'sm' && <span className="text-xs opacity-75 ml-1">/ 100</span>}
      </div>
      {showLabel && (
        <span className={cn('font-medium', colors.text, 'print:text-gray-700')}>
          {label || level}
        </span>
      )}
    </div>
  );
};

interface ProgressBarIndicatorProps {
  score: number; // 0-100 scale
  label: string;
  showScore?: boolean;
  height?: 'sm' | 'md' | 'lg';
}

export const ProgressBarIndicator: React.FC<ProgressBarIndicatorProps> = ({
  score,
  label,
  showScore = true,
  height = 'md'
}) => {
  const getSeverityColor = (score: number) => {
    if (score >= 85) return 'bg-green-500';
    if (score >= 70) return 'bg-blue-500';
    if (score >= 50) return 'bg-yellow-500';
    if (score >= 30) return 'bg-orange-500';
    return 'bg-red-500';
  };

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
          <span className="text-sm font-bold text-foreground">{score}</span>
        )}
      </div>
      <div className={cn('w-full bg-gray-200 rounded-full overflow-hidden', heightClasses[height])}>
        <div
          className={cn(
            'h-full transition-all duration-500 rounded-full',
            getSeverityColor(score),
            'print:bg-gray-800'
          )}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
};
