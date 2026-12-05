import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, TrendingDown, Award, Target, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PremiumScoreGauge } from '@/components/reports/shared/PremiumScoreGauge';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';

interface OverallScoreCardProps {
  score: number;
  previousScore?: number | null;
  skinType?: string;
  primaryConcerns?: string[];
}

export const OverallScoreCard: React.FC<OverallScoreCardProps> = ({
  score,
  previousScore,
  skinType,
  primaryConcerns = []
}) => {
  const getSeverityLevel = (s: number) => {
    if (s >= 85) return 'Excellent';
    if (s >= 70) return 'Good';
    if (s >= 50) return 'Fair';
    if (s >= 30) return 'Needs Attention';
    return 'Critical';
  };

  const getScoreChange = () => {
    if (!previousScore || previousScore === score) return null;
    const change = score - previousScore;
    return {
      value: Math.abs(change),
      isPositive: change > 0,
    };
  };

  const scoreChange = getScoreChange();
  const textColor = getScoringTextColor(score);
  const bgColor = getScoringBgColor(score);

  return (
    <div className="relative">
      <motion.div
        className="premium-card overflow-hidden print:border-gray-300"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.6, type: 'spring' }}
      >
        {/* Top accent */}
        <div className={cn('h-1.5', bgColor)} />

        <div className="p-8 print:p-4">
          <div className="grid md:grid-cols-2 gap-8">
            {/* Left: Premium Gauge */}
            <div className="flex flex-col items-center justify-center">
              <PremiumScoreGauge
                score={score}
                size={200}
                label={getSeverityLevel(score) + ' Health'}
                sublabel="Comprehensive Assessment"
              />
            </div>

            {/* Right: Details */}
            <div className="space-y-4">
              {/* Header */}
              <div>
                <h3 className="text-xl font-bold text-foreground mb-1 print:text-lg">Overall Skin Health</h3>
                <p className="text-sm text-muted-foreground">AI-powered comprehensive analysis</p>
              </div>

              {/* Score Change */}
              {scoreChange && (
                <motion.div
                  className={cn(
                    'flex items-center gap-3 p-4 rounded-xl border',
                    scoreChange.isPositive
                      ? 'bg-scoring-excellent/5 border-scoring-excellent/20'
                      : 'bg-scoring-poor/5 border-scoring-poor/20',
                    'print:bg-white print:border-gray-300'
                  )}
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.6 }}
                >
                  <div className={cn(
                    'w-10 h-10 rounded-full flex items-center justify-center',
                    scoreChange.isPositive ? 'bg-scoring-excellent/10' : 'bg-scoring-poor/10'
                  )}>
                    {scoreChange.isPositive
                      ? <TrendingUp className="w-5 h-5 text-scoring-excellent" />
                      : <TrendingDown className="w-5 h-5 text-scoring-poor" />
                    }
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-foreground">Progress Update</div>
                    <div className={cn(
                      'text-lg font-bold',
                      scoreChange.isPositive ? 'text-scoring-excellent' : 'text-scoring-poor'
                    )}>
                      {scoreChange.isPositive ? '+' : '-'}{scoreChange.value} points
                    </div>
                  </div>
                </motion.div>
              )}

              {/* Skin Type */}
              {skinType && (
                <motion.div
                  className="bg-category-medicine/5 border border-category-medicine/15 rounded-xl p-5 print:bg-white print:border-gray-300"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.7 }}
                >
                  <div className="text-sm font-semibold text-category-medicine mb-1 print:text-gray-700">Identified Skin Type</div>
                  <div className="text-2xl font-bold text-foreground capitalize print:text-xl">{skinType}</div>
                  <div className="text-xs text-muted-foreground mt-1">Based on comprehensive analysis</div>
                </motion.div>
              )}

              {/* Primary Concerns */}
              {primaryConcerns.length > 0 && (
                <motion.div
                  className="bg-scoring-average/5 border border-scoring-average/15 rounded-xl p-5 print:bg-white print:border-gray-300"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 }}
                >
                  <div className="text-sm font-semibold text-scoring-average mb-3 print:text-gray-700">Areas Requiring Attention</div>
                  <div className="flex items-center gap-4">
                    <div className="text-4xl font-black text-scoring-average print:text-gray-900">
                      {primaryConcerns.length}
                    </div>
                    <div>
                      <div className="text-sm text-foreground font-medium">
                        {primaryConcerns.length === 1 ? 'Primary Concern' : 'Primary Concerns'}
                      </div>
                      <div className="text-xs text-muted-foreground">Identified for treatment</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {primaryConcerns.slice(0, 3).map((concern, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1 bg-card rounded-full text-xs font-medium text-foreground border border-border/50"
                      >
                        {concern}
                      </span>
                    ))}
                  </div>
                </motion.div>
              )}
            </div>
          </div>
        </div>

        {/* Branding footer */}
        <div className="px-8 pb-4 print:hidden">
          <div className="premium-divider mb-2" />
          <p className="text-[9px] text-muted-foreground/50 text-right font-medium tracking-wide">
            Powered by MediKno AI
          </p>
        </div>
      </motion.div>
    </div>
  );
};
