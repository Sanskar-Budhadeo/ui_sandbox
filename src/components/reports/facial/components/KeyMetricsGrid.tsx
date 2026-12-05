import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Droplets, Sparkles, AlertCircle, Wind, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';

interface MetricData {
  label: string;
  value: number; // 0-100 scale
  icon: React.ReactNode;
  description?: string;
  color: string;
  gradient: string;
}

interface KeyMetricsGridProps {
  metrics: {
    acne?: number;
    pigmentation?: number;
    texture?: number;
    hydration?: number;
    aging?: number;
    redness?: number;
  };
  className?: string;
}

export const KeyMetricsGrid: React.FC<KeyMetricsGridProps> = ({
  metrics,
  className
}) => {
  const getSeverityConfig = (score: number) => {
    if (!Number.isFinite(score)) return {
      level: 'Not recorded', color: 'text-muted-foreground', bg: 'bg-muted',
      border: 'border-border', barColor: 'bg-muted', glowColor: ''
    };
    if (score >= 85) return {
      level: 'Excellent',
      color: 'text-scoring-excellent',
      bg: 'bg-scoring-excellent/10',
      border: 'border-scoring-excellent/40',
      barColor: 'bg-scoring-excellent',
      glowColor: 'shadow-scoring-excellent/20'
    };
    if (score >= 70) return {
      level: 'Good',
      color: 'text-scoring-good',
      bg: 'bg-scoring-good/10',
      border: 'border-scoring-good/40',
      barColor: 'bg-scoring-good',
      glowColor: 'shadow-scoring-good/20'
    };
    if (score >= 50) return {
      level: 'Fair',
      color: 'text-scoring-average',
      bg: 'bg-scoring-average/10',
      border: 'border-scoring-average/40',
      barColor: 'bg-scoring-average',
      glowColor: 'shadow-scoring-average/20'
    };
    if (score >= 30) return {
      level: 'Poor',
      color: 'text-scoring-poor',
      bg: 'bg-scoring-poor/10',
      border: 'border-scoring-poor/40',
      barColor: 'bg-scoring-poor',
      glowColor: 'shadow-scoring-poor/20'
    };
    return {
      level: 'Critical',
      color: 'text-scoring-critical',
      bg: 'bg-scoring-critical/10',
      border: 'border-scoring-critical/40',
      barColor: 'bg-scoring-critical',
      glowColor: 'shadow-scoring-critical/20'
    };
  };

  const metricsData: MetricData[] = [
    {
      label: 'Acne Control',
      value: metrics.acne ?? NaN,
      icon: <AlertCircle className="w-6 h-6" />,
      description: 'Breakouts & blemishes',
      color: 'from-pink-500 to-red-500',
      gradient: 'from-pink-50 to-red-50'
    },
    {
      label: 'Pigmentation',
      value: metrics.pigmentation ?? NaN,
      icon: <Sparkles className="w-6 h-6" />,
      description: 'Even skin tone',
      color: 'from-purple-500 to-pink-500',
      gradient: 'from-purple-50 to-pink-50'
    },
    {
      label: 'Texture Quality',
      value: metrics.texture ?? NaN,
      icon: <Activity className="w-6 h-6" />,
      description: 'Smoothness & scarring',
      color: 'from-blue-500 to-cyan-500',
      gradient: 'from-blue-50 to-cyan-50'
    },
    {
      label: 'Hydration',
      value: metrics.hydration ?? NaN,
      icon: <Droplets className="w-6 h-6" />,
      description: 'Moisture levels',
      color: 'from-cyan-500 to-blue-500',
      gradient: 'from-cyan-50 to-blue-50'
    }
  ];

  if (metrics.aging !== undefined) {
    metricsData.push({
      label: 'Aging Signs',
      value: metrics.aging,
      icon: <Wrench className="w-6 h-6" />,
      description: 'Fine lines & wrinkles',
      color: 'from-amber-500 to-orange-500',
      gradient: 'from-amber-50 to-orange-50'
    });
  }

  if (metrics.redness !== undefined) {
    metricsData.push({
      label: 'Redness',
      value: metrics.redness,
      icon: <Wind className="w-6 h-6" />,
      description: 'Inflammation levels',
      color: 'from-red-500 to-pink-500',
      gradient: 'from-red-50 to-pink-50'
    });
  }

  return (
    <div className={cn('grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className)}>
      {metricsData.map((metric, index) => {
        const config = getSeverityConfig(metric.value);

        return (
          <motion.div
            key={metric.label}
            className={cn(
              'group relative bg-white rounded-2xl border-2 overflow-hidden transition-all duration-300',
              'hover:shadow-2xl hover:scale-105 cursor-pointer',
              config.border,
              'print:hover:scale-100 print:shadow-none print:border-gray-300'
            )}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1, type: 'spring', stiffness: 100 }}
            whileHover={{ y: -5 }}
          >
            {/* Gradient Header */}
            <div className={cn(
              'h-24 bg-gradient-to-r p-6 relative overflow-hidden',
              metric.color,
              'print:bg-gray-100'
            )}>
              <div className="absolute inset-0 bg-black/10"></div>
              <div className="absolute -right-6 -top-6 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>

              <div className="relative flex items-center justify-between h-full">
                <div className="text-white print:text-gray-900">
                  {metric.icon}
                </div>
                <div className="text-right">
                  <div className="text-3xl font-black text-white print:text-gray-900">
                    {Number.isFinite(metric.value) ? metric.value : '—'}
                  </div>
                  <div className="text-xs text-white/80 print:text-gray-600">out of 100</div>
                </div>
              </div>
            </div>

            {/* Content Section */}
            <div className="p-6">
              {/* Title */}
              <h3 className="text-lg font-bold text-gray-900 mb-1">{metric.label}</h3>
              <p className="text-xs text-gray-500 mb-4 print:text-xs">{metric.description}</p>

              {/* Animated Progress Bar */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-gray-700">Health Score</span>
                  <span className={cn('font-bold px-2 py-0.5 rounded-full', config.bg, config.color, 'print:bg-gray-100 print:text-gray-900')}>
                    {config.level}
                  </span>
                </div>

                <div className="relative h-4 bg-gray-100 rounded-full overflow-hidden shadow-inner">
                  <motion.div
                    className={cn(
                      'absolute inset-y-0 left-0 rounded-full shadow-lg',
                      config.barColor,
                      'print:bg-gray-800'
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${Number.isFinite(metric.value) ? metric.value : 0}%` }}
                    transition={{ duration: 1.5, delay: index * 0.1 + 0.3, ease: 'easeOut' }}
                  >
                    {/* Shimmer Effect */}
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/30 to-transparent animate-shimmer print:hidden"></div>
                  </motion.div>
                </div>
              </div>

              {/* Status Indicator */}
              <div className="mt-4 flex items-center gap-2">
                <div className={cn(
                  'w-3 h-3 rounded-full',
                  !Number.isFinite(metric.value) ? 'bg-muted' : metric.value >= 85 ? 'bg-scoring-excellent animate-pulse' :
                  metric.value >= 70 ? 'bg-scoring-good animate-pulse' :
                  metric.value >= 50 ? 'bg-scoring-average animate-pulse' :
                  metric.value >= 30 ? 'bg-scoring-poor animate-pulse' : 'bg-scoring-critical animate-pulse',
                  'print:animate-none print:bg-gray-600'
                )}></div>
                <span className="text-xs text-gray-600 print:text-xs">
                  {metric.value >= 85 && 'Excellent condition - maintain current routine'}
                  {metric.value >= 70 && metric.value < 85 && 'Good condition - minor improvements possible'}
                  {metric.value >= 50 && metric.value < 70 && 'Fair condition - needs targeted treatment'}
                  {metric.value >= 30 && metric.value < 50 && 'Poor condition - immediate care recommended'}
                  {metric.value < 30 && 'Critical - urgent professional treatment needed'}
                </span>
              </div>

              {/* Score Breakdown */}
              <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-center">
                <div>
                  <div className="text-xl font-bold text-gray-900">{Number.isFinite(metric.value) ? Math.round(metric.value / 10) : '—'}</div>
                  <div className="text-xs text-gray-500 print:text-xs">Rating</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">{!Number.isFinite(metric.value) ? '—' : metric.value >= 70 ? '✓' : '✗'}</div>
                  <div className="text-xs text-gray-500 print:text-xs">Healthy</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-gray-900">{!Number.isFinite(metric.value) ? '—' : metric.value < 70 ? '!' : '○'}</div>
                  <div className="text-xs text-gray-500 print:text-xs">Action</div>
                </div>
              </div>
            </div>

            {/* Bottom Accent */}
            <div className={cn(
              'h-1.5 bg-gradient-to-r',
              metric.color,
              'print:hidden'
            )}></div>
          </motion.div>
        );
      })}
    </div>
  );
};
