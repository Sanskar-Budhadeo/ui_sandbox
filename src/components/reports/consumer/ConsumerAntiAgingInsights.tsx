import React from 'react';
import { AntiAgingAnalysis } from '@/types/skin-analysis';
import { Clock, Sparkles, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ConsumerAntiAgingInsightsProps {
  antiAgingAnalysis?: AntiAgingAnalysis;
  actualAge?: number;
}

const getScoreColor = (score: number): string => {
  if (score >= 80) return 'text-scoring-excellent';
  if (score >= 65) return 'text-scoring-good';
  if (score >= 50) return 'text-scoring-average';
  if (score >= 35) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

const getWrinkleLabel = (score: number): string => {
  if (score >= 80) return 'Minimal';
  if (score >= 65) return 'Mild';
  if (score >= 50) return 'Moderate';
  if (score >= 35) return 'Visible';
  return 'Prominent';
};

const getFirmnessLabel = (score: number): string => {
  if (score >= 80) return 'Excellent';
  if (score >= 65) return 'Good';
  if (score >= 50) return 'Fair';
  if (score >= 35) return 'Reduced';
  return 'Compromised';
};

export const ConsumerAntiAgingInsights: React.FC<ConsumerAntiAgingInsightsProps> = ({ 
  antiAgingAnalysis,
  actualAge 
}) => {
  if (!antiAgingAnalysis) return null;

  const { biological_age, collagen_score, wrinkle_map, firmness_map, aging_factors } = antiAgingAnalysis;
  
  // Calculate age difference
  const ageDifference = actualAge && biological_age ? actualAge - biological_age : null;
  const isYounger = ageDifference !== null && ageDifference > 0;

  // Process aging factors
  const processedFactors = aging_factors?.slice(0, 4)?.map(factor => {
    if (typeof factor === 'string') {
      return { factor, impact: 50, type: 'unknown' };
    }
    return factor;
  }) || [];

  return (
    <div className="bg-card rounded-xl border border-border p-4">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-base">⏰</span>
        <h3 className="text-sm font-semibold text-foreground">Anti-Aging Insights</h3>
      </div>

      {/* Biological Age Banner */}
      {biological_age && (
        <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg mb-4">
          <div>
            <p className="text-xs text-muted-foreground">Skin Age</p>
            <p className="text-xl font-bold text-foreground">{biological_age} years</p>
          </div>
          {ageDifference !== null && (
            <div className={cn(
              "flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium",
              isYounger 
                ? "bg-scoring-excellent/10 text-scoring-excellent" 
                : "bg-scoring-average/10 text-scoring-average"
            )}>
              {isYounger ? (
                <>
                  <TrendingDown className="h-3.5 w-3.5" />
                  <span>{Math.abs(ageDifference)} years younger</span>
                </>
              ) : (
                <>
                  <TrendingUp className="h-3.5 w-3.5" />
                  <span>{Math.abs(ageDifference)} years older</span>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Collagen Score */}
      {collagen_score !== undefined && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-category-skin" />
              <span className="text-xs font-medium text-foreground">Collagen Score</span>
            </div>
            <span className={cn("text-sm font-bold", getScoreColor(collagen_score))}>{collagen_score}/100</span>
          </div>
          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
            <div 
              className={cn("h-full rounded-full", 
                collagen_score >= 70 ? "bg-scoring-excellent" : 
                collagen_score >= 50 ? "bg-scoring-good" : "bg-scoring-average"
              )}
              style={{ width: `${collagen_score}%` }}
            />
          </div>
        </div>
      )}

      {/* Wrinkle Assessment */}
      {wrinkle_map && (
        <div className="mb-4">
          <p className="text-xs font-medium text-foreground mb-2">Wrinkle Assessment</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Forehead', score: wrinkle_map.forehead },
              { label: 'Eye Area', score: wrinkle_map.eye_area },
              { label: 'Nasolabial', score: wrinkle_map.nasolabial_folds },
              { label: 'Mouth', score: wrinkle_map.mouth_area },
            ].map(({ label, score }) => (
              <div key={label} className="flex items-center justify-between py-1">
                <span className="text-[10px] text-muted-foreground">{label}</span>
                <span className={cn("text-[10px] font-medium", getScoreColor(score || 0))}>
                  {getWrinkleLabel(score || 0)} ({score})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Firmness Map */}
      {firmness_map && (
        <div className="mb-4">
          <p className="text-xs font-medium text-foreground mb-2">Firmness Map</p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Forehead', score: firmness_map.forehead },
              { label: 'Cheeks', score: firmness_map.cheeks },
              { label: 'Jawline', score: firmness_map.jawline },
              { label: 'Neck', score: firmness_map.neck },
            ].map(({ label, score }) => (
              <div key={label} className="flex items-center justify-between py-1">
                <span className="text-[10px] text-muted-foreground">{label}</span>
                <span className={cn("text-[10px] font-medium", getScoreColor(score || 0))}>
                  {getFirmnessLabel(score || 0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Aging Factors */}
      {processedFactors.length > 0 && (
        <div className="pt-3 border-t border-border">
          <p className="text-xs font-medium text-foreground mb-2">Contributing Factors</p>
          <div className="flex flex-wrap gap-1.5">
            {processedFactors.map((factor, idx) => (
              <span 
                key={idx}
                className="text-[10px] px-2 py-0.5 bg-muted rounded-full text-muted-foreground"
              >
                {typeof factor === 'string' ? factor : factor.factor}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
