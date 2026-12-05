import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';

interface MetricCardProps {
  title: string;
  value: number | string;
  score?: number;
  unit?: string;
  trend?: 'up' | 'down' | 'stable';
  description?: string;
}

interface ClinicalMetricsGridProps {
  metrics: MetricCardProps[];
  columns?: 2 | 3 | 4;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  score,
  unit,
  trend,
  description
}) => {
  const getTrendIcon = () => {
    switch (trend) {
      case 'up': return <TrendingUp className="w-4 h-4 text-scoring-excellent" />;
      case 'down': return <TrendingDown className="w-4 h-4 text-scoring-poor" />;
      case 'stable': return <Minus className="w-4 h-4 text-scoring-average" />;
      default: return null;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-lg p-4 hover:shadow-md transition-shadow"
    >
      <div className="flex items-start justify-between mb-2">
        <h4 className="text-sm font-medium text-muted-foreground">{title}</h4>
        {trend && getTrendIcon()}
      </div>
      
      <div className="flex items-baseline space-x-1 mb-1">
        <span className={`text-2xl font-bold ${score ? getScoringTextColor(score) : 'text-foreground'}`}>
          {value}
        </span>
        {unit && (
          <span className="text-sm text-muted-foreground">{unit}</span>
        )}
      </div>

      {score && (
        <div className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${getScoringBgColor(score)} ${getScoringTextColor(score)}`}>
          Score: {score}
        </div>
      )}

      {description && (
        <p className="text-xs text-muted-foreground mt-2">{description}</p>
      )}
    </motion.div>
  );
};

export const ClinicalMetricsGrid: React.FC<ClinicalMetricsGridProps> = ({
  metrics,
  columns = 3
}) => {
  const gridCols = {
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
  };

  return (
    <div className={`grid ${gridCols[columns]} gap-4`}>
      {metrics.map((metric, index) => (
        <MetricCard key={index} {...metric} />
      ))}
    </div>
  );
};