import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Dna, TrendingUp, TrendingDown, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { getScoringTextColor, getScoringBgColor } from '@/components/ui/scoring-colors';
import { facialAgeComparison } from '@/lib/reports/facialReportValues';

interface BiologicalAgeAssessmentProps {
  patientAge?: number | null;
  biologicalAgeData?: {
    chronological_age: number;
    biological_skin_age: number;
    age_difference: number;
    aging_drivers: string[];
    photoaging_score?: number;
    elasticity_decline_score?: number;
    volume_loss_score?: number;
    clinical_implications: string;
  };
}

export const BiologicalAgeAssessment: React.FC<BiologicalAgeAssessmentProps> = ({ biologicalAgeData, patientAge }) => {
  const [displayChronoAge, setDisplayChronoAge] = useState(0);
  const [displayBioAge, setDisplayBioAge] = useState(0);

  const comparison = facialAgeComparison(biologicalAgeData?.chronological_age, biologicalAgeData?.biological_skin_age, patientAge);
  const chronological_age = comparison.chronologicalAge ?? 0;
  const biological_skin_age = comparison.skinAge ?? 0;

  useEffect(() => {
    if (!biologicalAgeData) return;
    const animate = (target: number, setter: (v: number) => void) => {
      const steps = 30;
      const inc = target / steps;
      let step = 0;
      const interval = setInterval(() => {
        step++;
        setter(Math.min(Math.round(inc * step), target));
        if (step >= steps) clearInterval(interval);
      }, 30);
      return interval;
    };
    const i1 = animate(chronological_age, setDisplayChronoAge);
    const i2 = animate(biological_skin_age, setDisplayBioAge);
    return () => { clearInterval(i1); clearInterval(i2); };
  }, [chronological_age, biological_skin_age, biologicalAgeData]);

  if (!biologicalAgeData) return null;

  const { aging_drivers = [], photoaging_score, elasticity_decline_score, volume_loss_score, clinical_implications } = biologicalAgeData;
  const age_difference = comparison.difference ?? 0;

  const isYounger = age_difference < 0;
  const isSame = age_difference === 0;
  const ageScore = Math.min(100, Math.max(0, 70 + (chronological_age - biological_skin_age) * 5));
  const textColor = getScoringTextColor(ageScore);
  const bgColor = getScoringBgColor(ageScore);

  // Comparison bar width
  const maxAge = Math.max(chronological_age, biological_skin_age) + 10;
  const chronoWidth = (chronological_age / maxAge) * 100;
  const bioWidth = (biological_skin_age / maxAge) * 100;

  return (
    <motion.section
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className="premium-card overflow-hidden print:border-gray-300"
    >
      {/* Top accent */}
      <div className={cn('h-1.5', bgColor)} />

      <div className="p-6">
        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <div className={cn('w-11 h-11 rounded-xl flex items-center justify-center', `${bgColor}/15`)}>
            <Dna className={cn('w-5 h-5', textColor)} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-foreground">Biological Skin Age</h2>
            <p className="text-xs text-muted-foreground">AI-estimated skin aging assessment</p>
          </div>
        </div>

        {/* Headline result */}
        {comparison.difference !== null && <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className={cn('text-center py-4 px-6 rounded-2xl mb-6', `${bgColor}/8`, 'border', `border-current/10`)}
        >
          <div className="flex items-center justify-center gap-2 mb-1">
            {isYounger && <Sparkles className={cn('w-5 h-5', textColor)} />}
            <span className={cn('text-base font-bold', textColor)}>
              {isSame
                ? 'Your skin matches your chronological age'
                : isYounger
                  ? `Your skin is ${Math.abs(age_difference)} year${Math.abs(age_difference) !== 1 ? 's' : ''} younger!`
                  : `Your skin appears ${age_difference} year${age_difference !== 1 ? 's' : ''} older`
              }
            </span>
          </div>
        </motion.div>}

        {/* Comparison bars */}
        <div className="space-y-4 mb-6">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-muted-foreground">Chronological Age</span>
              <span className="text-2xl font-black text-foreground tabular-nums">{comparison.chronologicalAge !== null ? displayChronoAge : 'Not recorded'}</span>
            </div>
            <div className="h-3 bg-muted/50 rounded-full overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-muted-foreground/30"
                initial={{ width: 0 }}
                animate={{ width: `${chronoWidth}%` }}
                transition={{ duration: 1, delay: 0.3, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-muted-foreground">Biological Skin Age</span>
              <span className={cn('text-2xl font-black tabular-nums', textColor)}>{comparison.skinAge !== null ? displayBioAge : 'Not recorded'}</span>
            </div>
            <div className="h-3 bg-muted/50 rounded-full overflow-hidden">
              <motion.div
                className={cn('h-full rounded-full', bgColor)}
                initial={{ width: 0 }}
                animate={{ width: `${bioWidth}%` }}
                transition={{ duration: 1, delay: 0.5, ease: [0.16, 1, 0.3, 1] }}
                style={{ filter: `drop-shadow(0 0 6px hsl(var(--${ageScore >= 70 ? 'scoring-excellent' : ageScore >= 50 ? 'scoring-average' : 'scoring-poor'}) / 0.4))` }}
              />
            </div>
          </div>
          {/* Difference badge */}
          {comparison.difference !== null && <div className="flex justify-center">
            <div className={cn('inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-sm font-bold', `${bgColor}/10`, textColor)}>
              {isYounger ? <TrendingDown className="w-4 h-4" /> : !isSame ? <TrendingUp className="w-4 h-4" /> : null}
              {age_difference > 0 ? '+' : ''}{age_difference} years
            </div>
          </div>}
        </div>

        {/* Sub-scores */}
        {(photoaging_score !== undefined || elasticity_decline_score !== undefined || volume_loss_score !== undefined) && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
            {photoaging_score !== undefined && (
              <div className="text-center p-3 rounded-xl bg-muted/30 border border-border/30">
                <div className={cn('text-xl font-bold', getScoringTextColor(100 - photoaging_score))}>{photoaging_score}</div>
                <div className="text-[10px] text-muted-foreground font-medium">Photoaging</div>
              </div>
            )}
            {elasticity_decline_score !== undefined && (
              <div className="text-center p-3 rounded-xl bg-muted/30 border border-border/30">
                <div className={cn('text-xl font-bold', getScoringTextColor(100 - elasticity_decline_score))}>{elasticity_decline_score}</div>
                <div className="text-[10px] text-muted-foreground font-medium">Elasticity Loss</div>
              </div>
            )}
            {volume_loss_score !== undefined && (
              <div className="text-center p-3 rounded-xl bg-muted/30 border border-border/30">
                <div className={cn('text-xl font-bold', getScoringTextColor(100 - volume_loss_score))}>{volume_loss_score}</div>
                <div className="text-[10px] text-muted-foreground font-medium">Volume Loss</div>
              </div>
            )}
          </div>
        )}

        {/* Aging Drivers */}
        {aging_drivers.length > 0 && (
          <div className="mb-5">
            <div className="text-sm font-semibold text-foreground mb-2">Key Aging Drivers</div>
            <div className="flex flex-wrap gap-2">
              {aging_drivers.map((driver, index) => (
                <motion.span
                  key={index}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.8 + index * 0.06 }}
                  className="text-xs px-3 py-1.5 rounded-full bg-muted text-muted-foreground font-medium border border-border/30"
                >
                  {driver}
                </motion.span>
              ))}
            </div>
          </div>
        )}

        {/* Clinical Implications */}
        <div className="p-4 rounded-xl bg-primary/5 border border-primary/15">
          <div className="text-xs font-semibold text-primary mb-1">Clinical Implications</div>
          <div className="text-sm text-muted-foreground">{clinical_implications}</div>
        </div>
      </div>
    </motion.section>
  );
};
