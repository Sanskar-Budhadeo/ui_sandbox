import React from 'react';
import { LucideIcon } from 'lucide-react';
import { Card, CardContent } from './card';
import { ProfessionalIcon } from './professional-icon';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

interface StatCardProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
  change?: {
    value: number;
    trend: 'up' | 'down';
  };
  variant?: 'default' | 'primary' | 'success' | 'warning';
  index?: number;
}

export const StatCard: React.FC<StatCardProps> = ({
  icon,
  label,
  value,
  change,
  variant = 'default',
  index = 0,
}) => {
  const variantStyles = {
    default: 'border-border',
    primary: 'border-primary/20 bg-primary/5',
    success: 'border-scoring-excellent/20 bg-scoring-excellent/5',
    warning: 'border-scoring-average/20 bg-scoring-average/5',
  };

  const getTrendColor = (trend: 'up' | 'down') => {
    return trend === 'up' ? 'text-scoring-excellent' : 'text-scoring-poor';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <Card className={cn(
        "transition-all duration-300 hover:shadow-lg hover:-translate-y-1",
        variantStyles[variant]
      )}>
        <CardContent className="p-6">
          <div className="flex items-start justify-between">
            <div className="space-y-3 flex-1">
              <div className="flex items-center gap-3">
                <ProfessionalIcon
                  icon={icon}
                  variant={variant === 'default' ? 'primary' : variant}
                  size="md"
                  container="subtle"
                />
                <p className="text-sm font-medium text-muted-foreground">
                  {label}
                </p>
              </div>
              <p className="text-3xl font-bold tracking-tight">
                {value}
              </p>
              {change && (
                <div className={cn(
                  "flex items-center gap-1 text-sm font-medium",
                  getTrendColor(change.trend)
                )}>
                  <span>{change.trend === 'up' ? '↑' : '↓'}</span>
                  <span>{Math.abs(change.value)}%</span>
                  <span className="text-muted-foreground">vs last month</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
