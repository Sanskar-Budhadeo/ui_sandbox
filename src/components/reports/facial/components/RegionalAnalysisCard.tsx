import React from 'react';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, TrendingUp, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RegionalMetrics {
  primaryDiagnosis: {
    condition: string;
    confidence: number;
    rationale: string;
  };
  acneScore: { score: number; rationale: string };
  texture: { score: number; rationale: string };
  redness: { score: number; rationale: string };
  hydration: { score: number; rationale: string };
  poreVisibility?: { score: number; rationale: string };
}

interface RegionalAnalysisCardProps {
  title: string;
  healthScore: number;
  imageUrl?: string | null;
  metrics: RegionalMetrics;
  isActive?: boolean;
  onClick?: () => void;
}

export const RegionalAnalysisCard: React.FC<RegionalAnalysisCardProps> = ({
  title,
  healthScore,
  imageUrl,
  metrics,
  isActive = false,
  onClick
}) => {
  const getSeverityConfig = (score: number) => {
    if (score >= 85) return {
      level: 'Excellent',
      gradient: 'from-scoring-excellent to-scoring-excellent',
      border: 'border-scoring-excellent/40',
      bg: 'bg-scoring-excellent/10',
      text: 'text-scoring-excellent',
      badge: 'bg-scoring-excellent',
      ring: 'ring-scoring-excellent/20'
    };
    if (score >= 70) return {
      level: 'Good',
      gradient: 'from-scoring-good to-scoring-good',
      border: 'border-scoring-good/40',
      bg: 'bg-scoring-good/10',
      text: 'text-scoring-good',
      badge: 'bg-scoring-good',
      ring: 'ring-scoring-good/20'
    };
    if (score >= 50) return {
      level: 'Fair',
      gradient: 'from-scoring-average to-scoring-average',
      border: 'border-scoring-average/40',
      bg: 'bg-scoring-average/10',
      text: 'text-scoring-average',
      badge: 'bg-scoring-average',
      ring: 'ring-scoring-average/20'
    };
    if (score >= 30) return {
      level: 'Poor',
      gradient: 'from-scoring-poor to-scoring-poor',
      border: 'border-scoring-poor/40',
      bg: 'bg-scoring-poor/10',
      text: 'text-scoring-poor',
      badge: 'bg-scoring-poor',
      ring: 'ring-scoring-poor/20'
    };
    return {
      level: 'Critical',
      gradient: 'from-scoring-critical to-scoring-critical',
      border: 'border-scoring-critical/40',
      bg: 'bg-scoring-critical/10',
      text: 'text-scoring-critical',
      badge: 'bg-scoring-critical',
      ring: 'ring-scoring-critical/20'
    };
  };

  const config = getSeverityConfig(healthScore);

  const topMetrics = [
    { label: 'Texture', value: metrics.texture.score, icon: '⚪' },
    { label: 'Hydration', value: metrics.hydration.score, icon: '💧' },
    { label: 'Acne', value: metrics.acneScore.score, icon: '🔴' },
    { label: 'Redness', value: metrics.redness.score, icon: '🟠' }
  ];

  return (
    <motion.div
      className={cn(
        'group rounded-2xl overflow-hidden transition-all duration-300 cursor-pointer bg-card',
        'hover:shadow-2xl hover:scale-[1.02]',
        'border-l-4', config.border,
        isActive ? cn('ring-4', config.ring, 'shadow-xl') : 'shadow-md border-r-2 border-t-2 border-b-2 border-r-border border-t-border border-b-border',
        'print:hover:scale-100 print:shadow-none print:border print:border-gray-300'
      )}
      onClick={onClick}
      whileHover={{ y: -5 }}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 200 }}
    >
      {/* Image Section with Overlay */}
      <div className="relative aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-200 overflow-hidden">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={`${title} analysis`}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-center text-gray-400">
              <Eye className="w-16 h-16 mx-auto mb-2 opacity-30" />
              <div className="text-sm font-medium">Image unavailable</div>
            </div>
          </div>
        )}

        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent"></div>

        {/* Floating Score Badge */}
        <motion.div
          className="absolute top-4 right-4"
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
        >
          <div className={cn(
            'relative w-20 h-20 rounded-full flex items-center justify-center shadow-2xl',
            'bg-white/95 backdrop-blur-md border-4',
            config.border,
            'print:bg-white print:border-gray-300'
          )}>
            <div className="text-center">
              <div className={cn('text-2xl font-black', config.text, 'print:text-gray-900')}>
                {healthScore}
              </div>
              <div className="text-xs font-semibold text-gray-500 -mt-1 print:text-gray-600">/100</div>
            </div>

            {/* Pulsing Ring */}
            <div className={cn(
              'absolute inset-0 rounded-full animate-ping opacity-20',
              config.badge,
              'print:hidden'
            )}></div>
          </div>
        </motion.div>

        {/* Status Badge */}
        <div className="absolute bottom-4 left-4">
          <motion.div
            className={cn(
              'px-4 py-2 rounded-full font-bold text-sm shadow-lg backdrop-blur-md',
              'bg-white/95 border-2',
              config.border,
              config.text,
              'print:bg-white print:border-gray-300 print:text-gray-900'
            )}
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
          >
            {config.level}
          </motion.div>
        </div>

        {/* Region Label */}
        <div className="absolute top-4 left-4">
          <div className="px-4 py-2 rounded-lg bg-white/95 backdrop-blur-md border border-white/40 shadow-lg print:bg-white print:border-gray-300">
            <div className="text-sm font-bold text-gray-900">{title}</div>
          </div>
        </div>
      </div>

      {/* Content Section */}
      <div className="p-6 space-y-5">
        {/* Primary Diagnosis */}
        <motion.div
          className={cn(
            'p-4 rounded-xl border-2',
            config.bg,
            config.border,
            'print:bg-gray-50 print:border-gray-300'
          )}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-start gap-3">
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5',
              config.badge,
              'print:bg-gray-400'
            )}>
              <CheckCircle2 className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-sm font-bold text-gray-900">Primary Diagnosis</h4>
                <span className={cn(
                  'text-xs font-semibold px-2 py-1 rounded-full',
                  config.bg,
                  config.text,
                  'print:bg-gray-100 print:text-gray-900'
                )}>
                  {metrics.primaryDiagnosis.confidence}% confident
                </span>
              </div>
              <div className="text-base font-bold text-gray-900 mb-1">
                {metrics.primaryDiagnosis.condition}
              </div>
              <p className="text-xs text-gray-600 leading-relaxed print:text-xs">
                {metrics.primaryDiagnosis.rationale}
              </p>
            </div>
          </div>
        </motion.div>

        {/* Key Metrics Mini Cards */}
        <div className="grid grid-cols-2 gap-3">
          {topMetrics.map((metric, idx) => {
            const metricConfig = getSeverityConfig(metric.value);
            return (
              <motion.div
                key={metric.label}
                className={cn(
                  'p-3 rounded-lg border-2 transition-all duration-200',
                  'hover:shadow-md',
                  metricConfig.border,
                  metricConfig.bg,
                  'print:bg-gray-50 print:border-gray-300'
                )}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 + idx * 0.05 }}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-gray-600 print:text-gray-700">{metric.label}</span>
                  <span className="text-base">{metric.icon}</span>
                </div>
                <div className={cn(
                  'text-2xl font-black',
                  metricConfig.text,
                  'print:text-gray-900'
                )}>
                  {metric.value}
                </div>
                <div className="text-xs text-gray-500 print:text-gray-600">{metricConfig.level}</div>

                {/* Mini Progress Bar */}
                <div className="mt-2 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                  <motion.div
                    className={cn(metricConfig.badge, 'h-full', 'print:bg-gray-600')}
                    initial={{ width: 0 }}
                    animate={{ width: `${metric.value}%` }}
                    transition={{ duration: 0.8, delay: 0.6 + idx * 0.05 }}
                  ></motion.div>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Attention Alert */}
        {healthScore < 70 && (
          <motion.div
            className="flex items-start gap-3 p-4 bg-gradient-to-r from-orange-50 to-red-50 border-2 border-orange-300 rounded-xl print:bg-gray-50 print:border-gray-300"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.8 }}
          >
            <div className="w-8 h-8 rounded-full bg-orange-500 flex items-center justify-center flex-shrink-0 print:bg-gray-400">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1">
              <div className="text-sm font-bold text-orange-900 mb-1 print:text-gray-900">
                Attention Required
              </div>
              <p className="text-xs text-orange-700 leading-relaxed print:text-gray-700">
                This area scores below optimal health levels. Review the detailed metrics and consider targeted treatments.
              </p>
            </div>
          </motion.div>
        )}

        {/* Progress Indicator */}
        {healthScore >= 70 && (
          <motion.div
            className="flex items-center gap-2 p-3 bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg print:bg-gray-50 print:border-gray-300"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            <TrendingUp className="w-5 h-5 text-green-600 print:text-gray-700" />
            <span className="text-sm font-semibold text-green-700 print:text-gray-700">
              Healthy - maintain current care routine
            </span>
          </motion.div>
        )}
      </div>

      {/* Bottom Accent Bar */}
      <div className={cn(
        'h-2 bg-gradient-to-r',
        config.gradient,
        'print:hidden'
      )}></div>
    </motion.div>
  );
};
