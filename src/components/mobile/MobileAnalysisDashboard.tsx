
import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Minus, LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MetricCardProps {
  title: string;
  value: number;
  unit?: string;
  trend?: number;
  icon: LucideIcon;
  color: string;
  bgColor: string;
  description?: string;
}

interface MobileAnalysisDashboardProps {
  metrics: MetricCardProps[];
  title: string;
  category: 'medicine' | 'cosmetic' | 'skin' | 'hair';
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit = '%',
  trend,
  icon: Icon,
  color,
  bgColor,
  description
}) => {
  const getTrendIcon = () => {
    if (!trend) return null;
    if (trend > 0) return <TrendingUp className="w-3 h-3 text-green-600" />;
    if (trend < 0) return <TrendingDown className="w-3 h-3 text-red-600" />;
    return <Minus className="w-3 h-3 text-gray-500" />;
  };

  const getTrendColor = () => {
    if (!trend) return 'text-gray-500';
    return trend > 0 ? 'text-green-600' : 'text-red-600';
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="bg-white rounded-xl p-4 shadow-sm border border-gray-100"
    >
      <div className="flex items-start justify-between mb-3">
        <div className={cn("p-2 rounded-lg", bgColor)}>
          <Icon className={cn("w-5 h-5", color)} />
        </div>
        {trend !== undefined && (
          <div className="flex items-center space-x-1">
            {getTrendIcon()}
            <span className={cn("text-xs font-medium", getTrendColor())}>
              {Math.abs(trend)}%
            </span>
          </div>
        )}
      </div>
      
      <div className="space-y-1">
        <div className="flex items-baseline space-x-1">
          <span className="text-2xl font-bold text-gray-900">
            {value}
          </span>
          <span className="text-sm text-gray-500 font-medium">
            {unit}
          </span>
        </div>
        
        <h3 className="text-sm font-semibold text-gray-700">
          {title}
        </h3>
        
        {description && (
          <p className="text-xs text-gray-500 line-clamp-2">
            {description}
          </p>
        )}
      </div>
      
      {/* Progress bar for percentage values */}
      {unit === '%' && (
        <div className="mt-3">
          <div className="w-full bg-gray-200 rounded-full h-1.5">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(value, 100)}%` }}
              transition={{ duration: 1, delay: 0.3 }}
              className={cn(
                "h-1.5 rounded-full",
                value >= 80 ? "bg-green-500" :
                value >= 60 ? "bg-yellow-500" :
                value >= 40 ? "bg-orange-500" : "bg-red-500"
              )}
            />
          </div>
        </div>
      )}
    </motion.div>
  );
};

export const MobileAnalysisDashboard: React.FC<MobileAnalysisDashboardProps> = ({
  metrics,
  title,
  category
}) => {
  const categoryColors = {
    medicine: "text-medicine-primary",
    cosmetic: "text-cosmetic-primary", 
    skin: "text-skin-primary",
    hair: "text-hair-primary"
  };

  return (
    <div className="space-y-4">
      <div className="text-center">
        <h2 className={cn(
          "text-lg font-bold mb-2",
          categoryColors[category]
        )}>
          {title}
        </h2>
        <div className="w-12 h-0.5 bg-gradient-to-r from-transparent via-current to-transparent mx-auto opacity-30" />
      </div>
      
      <div className="grid grid-cols-2 gap-3">
        {metrics.map((metric, index) => (
          <motion.div
            key={metric.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
          >
            <MetricCard {...metric} />
          </motion.div>
        ))}
      </div>
    </div>
  );
};
