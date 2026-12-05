import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ComprehensiveSkinScores } from "@/types/skin-analysis";
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from "@/components/ui/scoring-colors";

interface ComprehensiveSkinScoreCardProps {
  scores: ComprehensiveSkinScores;
  className?: string;
}

interface ScoreDisplayProps {
  label: string;
  scoreData: {
    score: number;
    rationale: string;
    confidence: number;
    zone_analysis?: Record<string, number>;
  };
}

const ScoreDisplay: React.FC<ScoreDisplayProps> = ({ label, scoreData }) => {
  const { score, rationale, confidence } = scoreData;

  // Scores are stored on a 0-100 scale (verified in DB).
  const scoreValue = Math.max(0, Math.min(100, Math.round(score)));
  const scoreColorClass = getScoringTextColor(scoreValue);
  const scoreBgClass = getScoringBgColor(scoreValue);
  const scoreLabel = getScoringLabel(scoreValue);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-3 sm:p-4 border border-border/20 rounded-lg bg-card hover:shadow-md transition-shadow"
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h4 className="font-medium text-foreground">{label}</h4>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <button className="print:hidden">
                  <Info className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                </button>
              </TooltipTrigger>
              <TooltipContent className="max-w-xs">
                <p className="text-xs">{rationale}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 mb-2">
        <span className={`text-xl sm:text-2xl font-bold ${scoreColorClass}`}>
          {scoreValue}
          <span className="text-sm font-medium text-muted-foreground">/100</span>
        </span>
        <Badge variant="outline" className={`${scoreBgClass}/20 ${scoreColorClass} text-xs`}>
          {scoreLabel}
        </Badge>
      </div>

      <Progress value={scoreValue} className="h-2 mb-2" />

      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">
          Confidence: {confidence}%
        </span>
        <span className="text-muted-foreground">
          0–100 scale (higher is better)
        </span>
      </div>
    </motion.div>
  );
};

export const ComprehensiveSkinScoreCard: React.FC<ComprehensiveSkinScoreCardProps> = ({
  scores,
  className = ""
}) => {
  const scoreCategories = [
    { key: 'spots', label: 'Spots' },
    { key: 'wrinkles', label: 'Wrinkles' },
    { key: 'acne', label: 'Acne' },
    { key: 'eyebags', label: 'Eyebags' },
    { key: 'redness', label: 'Redness' },
    { key: 'pores', label: 'Pores' },
    { key: 'droopy_upper_eyelid', label: 'Droopy Upper Eyelid' },
    { key: 'droopy_lower_eyelid', label: 'Droopy Lower Eyelid' },
    { key: 'moisture', label: 'Moisture' },
    { key: 'firmness', label: 'Firmness' },
    { key: 'radiance', label: 'Radiance' },
    { key: 'oiliness', label: 'Oiliness' },
    { key: 'dark_circles', label: 'Dark Circles' },
    { key: 'tear_trough', label: 'Tear Trough' },
    { key: 'texture', label: 'Texture' }
  ] as const;

  return (
    <Card className={`border-none shadow-xl bg-gradient-to-br from-background to-muted/20 ${className}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-skin-primary">
          Comprehensive Skin Analysis Scores
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          Each score is on a 0–100 scale where higher means healthier skin in that parameter
        </p>
      </CardHeader>
      
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {scoreCategories.map((category, index) => {
            const scoreData = scores[category.key as keyof ComprehensiveSkinScores];
            
            if (!scoreData) return null;
            
            return (
              <motion.div
                key={category.key}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05, duration: 0.3 }}
              >
                <ScoreDisplay
                  label={category.label}
                  scoreData={scoreData}
                />
              </motion.div>
            );
          })}
        </div>
        
        <div className="mt-6 p-4 bg-muted/30 rounded-lg border-l-4 border-skin-primary">
          <p className="text-sm text-muted-foreground font-medium mb-1">Scoring Guide</p>
          <p className="text-xs text-muted-foreground">
            These comprehensive scores assess your skin's current condition across multiple parameters. 
            Higher scores indicate better skin health in each category. Use these insights to track 
            progress and guide your skincare routine.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};