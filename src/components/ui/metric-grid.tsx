
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from './card';
import { Icon, IconProps } from './icon';
import { ScoreIndicator } from './score-indicator';
import { Grid } from './layout';
import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

export interface MetricData {
  id: string;
  label: string;
  value: number;
  unit?: string;
  icon: LucideIcon;
  description?: string;
  trend?: number;
  category?: 'medicine' | 'cosmetic' | 'skin' | 'hair';
}

export interface MetricCardProps {
  metric: MetricData;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'compact' | 'detailed';
  showTrend?: boolean;
  className?: string;
}

export interface MetricGridProps {
  metrics: MetricData[];
  title?: string;
  description?: string;
  cols?: 1 | 2 | 3 | 4 | 'auto';
  variant?: 'default' | 'compact' | 'detailed';
  showTrends?: boolean;
  className?: string;
}

const MetricCard: React.FC<MetricCardProps> = ({
  metric,
  size = 'md',
  variant = 'default',
  showTrend = false,
  className
}) => {
  const sizeClasses = {
    sm: 'p-3',
    md: 'p-4', 
    lg: 'p-6'
  };

  const iconSizes = {
    sm: 'sm' as const,
    md: 'md' as const,
    lg: 'lg' as const
  };

  const getValueSize = () => {
    switch (size) {
      case 'sm': return 'text-xl';
      case 'lg': return 'text-4xl';
      default: return 'text-3xl';
    }
  };

  return (
    <Card 
      className={cn(
        'transition-all duration-200 hover:shadow-md',
        variant === 'compact' && 'border-0 shadow-sm',
        className
      )}
      category={metric.category}
      variant={variant === 'compact' ? 'minimal' : 'default'}
    >
      <CardContent className={sizeClasses[size]}>
        <div className="flex items-start justify-between mb-2">
          <Icon 
            icon={metric.icon} 
            size={iconSizes[size]}
            variant={metric.category || 'default'}
          />
          {showTrend && metric.trend !== undefined && (
            <div className={cn(
              'text-xs font-medium px-2 py-1 rounded-full',
              metric.trend > 0 ? 'bg-scoring-excellent/10 text-scoring-excellent' :
              metric.trend < 0 ? 'bg-scoring-poor/10 text-scoring-poor' :
              'bg-muted text-muted-foreground'
            )}>
              {metric.trend > 0 ? '+' : ''}{metric.trend}%
            </div>
          )}
        </div>
        
        <div className="space-y-2">
          <div className={cn('font-bold text-foreground', getValueSize())}>
            {metric.value}{metric.unit || '%'}
          </div>
          
          <div className="text-sm font-medium text-muted-foreground">
            {metric.label}
          </div>
          
          {variant === 'detailed' && metric.description && (
            <div className="text-xs text-muted-foreground">
              {metric.description}
            </div>
          )}
          
          <ScoreIndicator 
            score={metric.value} 
            variant="badge" 
            size="sm"
            showLabel={false}
          />
        </div>
      </CardContent>
    </Card>
  );
};

export const MetricGrid: React.FC<MetricGridProps> = ({
  metrics,
  title,
  description,
  cols = 'auto',
  variant = 'default',
  showTrends = false,
  className
}) => {
  return (
    <div className={cn('space-y-6', className)}>
      {(title || description) && (
        <div className="space-y-2">
          {title && (
            <h3 className="text-heading-lg font-semibold text-foreground">
              {title}
            </h3>
          )}
          {description && (
            <p className="text-body-md text-muted-foreground">
              {description}
            </p>
          )}
        </div>
      )}
      
      <Grid cols={cols} className="gap-4">
        {metrics.map((metric) => (
          <MetricCard
            key={metric.id}
            metric={metric}
            variant={variant}
            showTrend={showTrends}
          />
        ))}
      </Grid>
    </div>
  );
};
