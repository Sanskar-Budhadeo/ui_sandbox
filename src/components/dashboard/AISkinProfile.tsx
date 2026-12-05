import React from 'react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { 
  TrendingUp, 
  TrendingDown,
  Minus,
  CheckCircle,
  ArrowRight,
  Brain,
  Sparkles
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { generateSkinProfile } from '@/utils/aiProfileAnalyzer';
import { getScoringTextColor } from '@/components/ui/scoring-colors';
import { MobileCard } from '@/components/ui/mobile-card';

interface AISkinProfileProps {
  skinAnalyses: any[];
  isLoading: boolean;
}

export const AISkinProfile: React.FC<AISkinProfileProps> = ({ skinAnalyses, isLoading }) => {
  const navigate = useNavigate();

  // Generate comprehensive AI profile
  const aiProfile = generateSkinProfile(skinAnalyses || []);

  const getTrendIcon = (direction: string) => {
    switch (direction) {
      case 'improving': return <TrendingUp className="h-3 w-3 text-scoring-good" />;
      case 'declining': return <TrendingDown className="h-3 w-3 text-scoring-poor" />;
      default: return <Minus className="h-3 w-3 text-scoring-average" />;
    }
  };

  if (isLoading) {
    return (
      <MobileCard className="p-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center">
            <Sparkles className="h-3.5 w-3.5 text-category-skin animate-pulse" />
          </div>
          <div className="flex-1">
            <div className="h-3 bg-muted rounded w-20 animate-pulse"></div>
            <div className="h-2 bg-muted rounded w-16 mt-1 animate-pulse"></div>
          </div>
        </div>
      </MobileCard>
    );
  }

  if (!aiProfile) {
    return (
      <MobileCard className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-category-skin/20 flex items-center justify-center">
              <Brain className="h-3.5 w-3.5 text-category-skin" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Skin Profile</h3>
              <p className="text-xs text-muted-foreground">Start analysis to unlock</p>
            </div>
          </div>
          <Button
            variant="skin"
            size="sm"
            onClick={() => navigate('/scan?category=skin')}
            className="h-8 text-xs"
          >
            Analyze
          </Button>
        </div>
      </MobileCard>
    );
  }

  return (
    <MobileCard className="p-3">
      {/* Compact Header with Score & Trend Inline */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center">
            <Sparkles className="h-3.5 w-3.5 text-category-skin" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Skin Profile</h3>
            <p className="text-xs text-muted-foreground">{aiProfile.healthJourney}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`text-lg font-bold ${getScoringTextColor(aiProfile.overallScore)}`}>
            {aiProfile.overallScore}
          </span>
          {aiProfile.trends.length > 0 && getTrendIcon(aiProfile.trends[0].direction)}
        </div>
      </div>

      {/* Single Insight + Single Recommendation */}
      <div className="bg-muted/50 rounded-lg p-2 border border-border">
        {aiProfile.insights[0] && (
          <p className="text-xs text-muted-foreground mb-1.5">
            💡 {aiProfile.insights[0]}
          </p>
        )}
        {aiProfile.recommendations[0] && (
          <div className="flex items-start gap-1.5 text-xs">
            <CheckCircle className="h-3 w-3 text-scoring-good flex-shrink-0 mt-0.5" />
            <span className="text-foreground">{aiProfile.recommendations[0]}</span>
          </div>
        )}
      </div>

      {/* Full Report Link */}
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/reports')}
        className="w-full mt-2 h-7 text-xs text-category-skin hover:bg-muted"
      >
        Full Report
        <ArrowRight className="h-3 w-3 ml-1" />
      </Button>
    </MobileCard>
  );
};
