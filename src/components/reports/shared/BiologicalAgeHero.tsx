import React from 'react';
import { motion } from 'framer-motion';
import { Dna, TrendingUp, TrendingDown, Minus, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';
import { facialAgeComparison } from '@/lib/reports/facialReportValues';

interface BiologicalAgeHeroProps {
  chronologicalAge: number;
  biologicalAge: number;
  agingDrivers?: string[];
  compact?: boolean;
  className?: string;
}

export const BiologicalAgeHero: React.FC<BiologicalAgeHeroProps> = ({
  chronologicalAge,
  biologicalAge,
  agingDrivers = [],
  compact = false,
  className
}) => {
  const age = facialAgeComparison(chronologicalAge, biologicalAge);
  const ageDifference = age.difference ?? 0;
  const isYounger = ageDifference < 0;
  const isSame = ageDifference === 0;

  // Map age difference to a score for color coding
  // Younger skin = higher score (better)
  const ageScore = Math.min(100, Math.max(0, 70 + (chronologicalAge - biologicalAge) * 5));
  const textColor = getScoringTextColor(ageScore);
  const bgColor = getScoringBgColor(ageScore);

  if (compact) {
    return (
      <div className={cn(
        'flex items-center gap-3 p-3 rounded-xl border border-border bg-card',
        className
      )}>
        <div className={cn('w-10 h-10 rounded-lg flex items-center justify-center', `${bgColor}/15`)}>
          <Dna className={cn('w-5 h-5', textColor)} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-muted-foreground">Biological Skin Age</p>
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold text-foreground">{age.skinAge ?? 'Not recorded'}</span>
            <span className="text-xs text-muted-foreground">vs {age.chronologicalAge ?? 'Not recorded'} actual</span>
            {age.difference !== null && !isSame && (
              <span className={cn('text-xs font-semibold', textColor)}>
                ({isYounger ? '' : '+'}{ageDifference}y)
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border bg-card shadow-sm',
        className
      )}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Subtle gradient accent */}
      <div className={cn('absolute top-0 left-0 right-0 h-1', bgColor)} />

      <div className="p-6">
        {/* Header */}
        <div className="flex items-center gap-2 mb-6">
          <Dna className={cn('w-5 h-5', textColor)} />
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Biological Skin Age
          </h3>
        </div>

        {/* Age Comparison */}
        <div className="flex items-center justify-center gap-8 mb-6">
          <div className="text-center">
            <div className="text-2xl font-black text-foreground">{age.chronologicalAge ?? 'Not recorded'}</div>
            <div className="text-xs text-muted-foreground mt-1 font-medium">Your Age</div>
          </div>

          <div className="flex flex-col items-center">
            <div className={cn(
              'w-10 h-10 rounded-full flex items-center justify-center mb-1',
              `${bgColor}/15`
            )}>
              {age.difference === null ? <Minus className="w-5 h-5 text-muted-foreground" /> : isYounger ? (
                <TrendingDown className={cn('w-5 h-5', textColor)} />
              ) : isSame ? (
                <Minus className="w-5 h-5 text-muted-foreground" />
              ) : (
                <TrendingUp className={cn('w-5 h-5', textColor)} />
              )}
            </div>
            <span className="text-xs text-muted-foreground">vs</span>
          </div>

          <div className="text-center">
            <div className={cn('text-2xl font-black', textColor)}>{age.skinAge ?? 'Not recorded'}</div>
            <div className="text-xs text-muted-foreground mt-1 font-medium">Skin Age</div>
          </div>
        </div>

        {/* Headline */}
        {age.difference !== null && <div className={cn(
          'text-center py-3 px-4 rounded-xl mb-4',
          `${bgColor}/10`
        )}>
          <div className="flex items-center justify-center gap-2">
            {isYounger && <Sparkles className={cn('w-4 h-4', textColor)} />}
            <span className={cn('text-sm font-semibold', textColor)}>
              {isSame
                ? 'Your skin matches your chronological age'
                : isYounger
                  ? `Your skin is ${Math.abs(ageDifference)} year${Math.abs(ageDifference) !== 1 ? 's' : ''} younger!`
                  : `Your skin appears ${ageDifference} year${ageDifference !== 1 ? 's' : ''} older`
              }
            </span>
          </div>
        </div>}

        {/* Aging Drivers */}
        {agingDrivers.length > 0 && (
          <div>
            <div className="text-xs font-medium text-muted-foreground mb-2">Key Aging Drivers</div>
            <div className="flex flex-wrap gap-1.5">
              {agingDrivers.slice(0, 5).map((driver, idx) => (
                <span
                  key={idx}
                  className="text-xs px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-medium"
                >
                  {driver}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
};
