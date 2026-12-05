
import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';

interface CompactMetricCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeDirection?: 'up' | 'down' | 'neutral';
  icon: LucideIcon;
  color: string;
  bgColor?: string;
  trend?: number[];
}

export const CompactMetricCard: React.FC<CompactMetricCardProps> = ({
  title,
  value,
  change,
  changeDirection = 'neutral',
  icon: Icon,
  color,
  bgColor,
  trend
}) => {
  const getChangeColor = () => {
    switch (changeDirection) {
      case 'up': return 'text-scoring-good';
      case 'down': return 'text-scoring-poor';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      transition={{ duration: 0.2 }}
      className="h-full"
    >
      <Card className={`h-full border border-border shadow-sm hover:shadow-lg transition-all duration-200 ${bgColor || 'bg-card'} overflow-hidden`}>
        <CardContent className="p-4 h-full flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className={`p-2 rounded-lg ${bgColor || 'bg-muted'} border border-border/50`}>
              <Icon className={`h-4 w-4 ${color}`} />
            </div>
            {trend && (
              <div className="w-12 h-6 flex-shrink-0">
                <svg viewBox="0 0 48 24" className="w-full h-full">
                  <polyline
                    fill="none"
                    stroke={`hsl(var(--${color.replace('text-', '')}))`}
                    strokeWidth="2"
                    points={trend.map((val, idx) => `${idx * 8},${24 - val * 0.48}`).join(' ')}
                    className="drop-shadow-sm"
                  />
                </svg>
              </div>
            )}
          </div>
          
          <div className="space-y-1">
            <h3 className="text-sm font-medium text-muted-foreground leading-tight">{title}</h3>
            <div className="flex items-baseline justify-between">
              <span className="text-2xl font-bold text-foreground tracking-tight">{value}</span>
              {change && (
                <span className={`text-xs font-medium ${getChangeColor()} px-2 py-1 rounded-full bg-background/50`}>
                  {change}
                </span>
              )}
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
