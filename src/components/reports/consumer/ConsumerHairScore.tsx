import React from 'react';
import { Badge } from '@/components/ui/badge';
import { HairAnalysis } from '@/types/hair-analysis';
import { Sparkles } from 'lucide-react';

interface ConsumerHairScoreProps {
  analysis: HairAnalysis;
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

export const ConsumerHairScore: React.FC<ConsumerHairScoreProps> = ({ analysis }) => {
  const score = analysis.overall_health_score || 0;
  const config = getScoreConfig(score);
  
  const hairType = analysis.hair_type || 'Unknown';
  const curlPattern = analysis.curl_pattern;
  const thickness = analysis.strand_thickness || analysis.density;

  return (
    <div className="bg-card rounded-xl border border-border p-3 sm:p-4">
      {/* Compact Hero - Single Row */}
      <div className="flex items-center gap-3 mb-3">
        {/* Score Circle - Smaller */}
        <div className="relative w-14 h-14 rounded-full bg-muted flex items-center justify-center border-2 border-border flex-shrink-0">
          <span className={`text-xl font-bold ${getScoreColor(score)}`}>
            {score}
          </span>
          <div className="absolute -bottom-0.5 -right-0.5 bg-card rounded-full p-0.5">
            <Sparkles className={`w-3.5 h-3.5 ${getScoreColor(score)}`} />
          </div>
        </div>
        
        {/* Title & Badge - Inline */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-base font-bold text-foreground">
              Hair Health
            </h2>
            <Badge className={`${config.color} text-xs px-2 py-0.5`}>
              {config.emoji} {config.label}
            </Badge>
          </div>
          {analysis.health_status && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2 break-words">
              {analysis.health_status}
            </p>
          )}
        </div>
      </div>

      {/* Compact Stats Row */}
      <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
        <div className="flex-1 basis-[28%] min-w-[88px] text-center p-1.5 bg-muted/50 rounded-lg">
          <p className="text-[10px] text-muted-foreground">Type</p>
          <p className="text-xs font-semibold text-foreground capitalize break-words line-clamp-2">{hairType}</p>
        </div>
        {curlPattern && (
          <div className="flex-1 basis-[28%] min-w-[88px] text-center p-1.5 bg-muted/50 rounded-lg">
            <p className="text-[10px] text-muted-foreground">Curl</p>
            <p className="text-xs font-semibold text-foreground break-words line-clamp-2">{curlPattern}</p>
          </div>
        )}
        {thickness && (
          <div className="flex-1 basis-[28%] min-w-[88px] text-center p-1.5 bg-muted/50 rounded-lg">
            <p className="text-[10px] text-muted-foreground">Thickness</p>
            <p className="text-xs font-semibold text-foreground capitalize break-words line-clamp-2">{thickness}</p>
          </div>
        )}
      </div>
    </div>
  );
};
