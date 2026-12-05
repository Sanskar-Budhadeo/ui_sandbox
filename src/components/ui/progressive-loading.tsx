import React from 'react';
import { cn } from '@/lib/utils';

interface ProgressiveLoadingProps {
  children: React.ReactNode;
  loading?: boolean;
  fallback?: React.ReactNode;
  className?: string;
}

export const ProgressiveLoading: React.FC<ProgressiveLoadingProps> = ({
  children,
  loading = false,
  fallback,
  className
}) => {
  if (loading && fallback) {
    return <div className={cn("animate-pulse", className)}>{fallback}</div>;
  }

  return <div className={className}>{children}</div>;
};

interface SkeletonProps {
  className?: string;
  variant?: 'default' | 'card' | 'text' | 'avatar';
}

export const Skeleton: React.FC<SkeletonProps> = ({ 
  className, 
  variant = 'default' 
}) => {
  const baseClasses = "bg-muted animate-pulse rounded";
  
  const variantClasses = {
    default: "h-4 w-full",
    card: "h-24 w-full",
    text: "h-3 w-3/4",
    avatar: "h-10 w-10 rounded-full"
  };

  return (
    <div 
      className={cn(
        baseClasses,
        variantClasses[variant],
        className
      )} 
    />
  );
};

interface TimelineSkeletonProps {
  count?: number;
}

export const TimelineSkeleton: React.FC<TimelineSkeletonProps> = ({ 
  count = 5 
}) => {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="flex items-start space-x-4 p-4 border rounded-lg">
          <Skeleton variant="avatar" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/4" />
            <Skeleton variant="text" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
};

interface SessionSkeletonProps {
  count?: number;
}

export const SessionSkeleton: React.FC<SessionSkeletonProps> = ({ 
  count = 3 
}) => {
  return (
    <div className="space-y-6">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center space-x-3">
              <Skeleton className="h-6 w-24" />
              <Skeleton className="h-4 w-16" />
            </div>
            <Skeleton className="h-8 w-20" />
          </div>
          <Skeleton className="h-4 w-3/4 mb-2" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
};