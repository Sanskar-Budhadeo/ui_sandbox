import React from 'react';
import { Badge } from '@/components/ui/badge';
import { SkinAnalysis } from '@/types/skin-analysis';
import { Droplets, Zap, Shield } from 'lucide-react';

interface ConsumerSkinScoreProps {
  analysis: SkinAnalysis;
}

const getScoreConfig = (score: number) => {
  if (score >= 85) return { label: 'Excellent', color: 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30', emoji: '✨' };
  if (score >= 70) return { label: 'Good', color: 'bg-scoring-good/15 text-scoring-good border-scoring-good/30', emoji: '👍' };
  if (score >= 50) return { label: 'Average', color: 'bg-scoring-average/15 text-scoring-average border-scoring-average/30', emoji: '📊' };
  if (score >= 30) return { label: 'Needs Attention', color: 'bg-scoring-poor/15 text-scoring-poor border-scoring-poor/30', emoji: '⚠️' };
  return { label: 'Requires Care', color: 'bg-scoring-critical/15 text-scoring-critical border-scoring-critical/30', emoji: '🚨' };
};

const getScoreColor = (score: number) => {
  if (score >= 85) return 'text-scoring-excellent';
  if (score >= 70) return 'text-scoring-good';
  if (score >= 50) return 'text-scoring-average';
  if (score >= 30) return 'text-scoring-poor';
  return 'text-scoring-critical';
};

const getBarrierLabel = (strength: string) => {
  const s = strength?.toLowerCase() || '';
  if (s.includes('strong') || s.includes('excellent')) return { label: 'Strong', color: 'text-scoring-excellent' };
  if (s.includes('moderate') || s.includes('good')) return { label: 'Moderate', color: 'text-scoring-good' };
  if (s.includes('weak') || s.includes('compromised')) return { label: 'Weak', color: 'text-scoring-poor' };
  return { label: strength || 'Unknown', color: 'text-muted-foreground' };
};

export const ConsumerSkinScore: React.FC<ConsumerSkinScoreProps> = ({ analysis }) => {
  const score = analysis.overall_health_score || 0;
  const config = getScoreConfig(score);
  const barrier = getBarrierLabel(analysis.barrier_strength);

  return (
    <div className="bg-card rounded-xl border border-border p-3 sm:p-4">
      {/* Compact Hero - Single Row */}
      <div className="flex items-center gap-3 mb-3">
        {/* Score Circle - Smaller */}
        <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center border-2 border-border flex-shrink-0">
          <span className={`text-xl font-bold ${getScoreColor(score)}`}>
            {score}
          </span>
        </div>
        
        {/* Title & Badge - Inline */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-foreground">
              Skin Health
            </h2>
            <Badge className={`${config.color} text-xs px-2 py-0.5`}>
              {config.emoji} {config.label}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 capitalize">
            {analysis.skin_type || 'Unknown'} Skin
            {analysis.anti_aging_analysis?.biological_age && (
              <span className="ml-2">• Skin Age ~{analysis.anti_aging_analysis.biological_age}y</span>
            )}
          </p>
        </div>
      </div>

      {/* Compact Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-border">
        <div className="flex items-center gap-1.5 p-1.5 bg-muted/50 rounded-lg">
          <Droplets className={`w-3.5 h-3.5 ${getScoreColor(analysis.hydration_level || 0)}`} />
          <div>
            <p className="text-[10px] text-muted-foreground leading-none">Hydration</p>
            <p className={`text-xs font-bold ${getScoreColor(analysis.hydration_level || 0)}`}>
              {analysis.hydration_level || 0}%
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 p-1.5 bg-muted/50 rounded-lg">
          <Zap className={`w-3.5 h-3.5 ${getScoreColor(analysis.elasticity_score || 0)}`} />
          <div>
            <p className="text-[10px] text-muted-foreground leading-none">Elasticity</p>
            <p className={`text-xs font-bold ${getScoreColor(analysis.elasticity_score || 0)}`}>
              {analysis.elasticity_score || 0}%
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-1.5 p-1.5 bg-muted/50 rounded-lg">
          <Shield className={`w-3.5 h-3.5 ${barrier.color}`} />
          <div>
            <p className="text-[10px] text-muted-foreground leading-none">Barrier</p>
            <p className={`text-xs font-bold ${barrier.color}`}>
              {barrier.label}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
