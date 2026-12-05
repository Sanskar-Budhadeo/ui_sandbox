import React from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Minus, Sparkles } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { HealthScore } from "@/consumer/hooks/usePatientJourneyData";
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from "@/components/ui/scoring-colors";
import { cn } from "@/lib/utils";

interface HealthScoreHeroProps {
  scores: HealthScore[];
  userName?: string;
}

export const HealthScoreHero: React.FC<HealthScoreHeroProps> = ({ scores, userName }) => {
  const overallScore = scores.find(s => s.category === 'Overall Health');
  const score = overallScore?.score || 0;
  const trend = overallScore?.trend || 'stable';
  const previousScore = overallScore?.previousScore;

  const getTrendIcon = () => {
    switch (trend) {
      case 'up': return <TrendingUp className="h-5 w-5 text-scoring-excellent" />;
      case 'down': return <TrendingDown className="h-5 w-5 text-scoring-poor" />;
      default: return <Minus className="h-5 w-5 text-muted-foreground" />;
    }
  };

  const getTrendText = () => {
    if (!previousScore) return null;
    const diff = score - previousScore;
    if (diff === 0) return "No change";
    return `${diff > 0 ? '+' : ''}${diff}% from last`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary/10 via-background to-secondary/10 border p-6 md:p-8"
    >
      {/* Background decoration */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
      <div className="absolute bottom-0 left-0 w-48 h-48 bg-secondary/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />

      <div className="relative z-10 flex flex-col md:flex-row items-center gap-6 md:gap-10">
        {/* Score Circle */}
        <div className="relative">
          <svg className="w-36 h-36 md:w-44 md:h-44 transform -rotate-90">
            <circle
              cx="50%"
              cy="50%"
              r="45%"
              stroke="currentColor"
              strokeWidth="8"
              fill="none"
              className="text-muted/20"
            />
            <motion.circle
              cx="50%"
              cy="50%"
              r="45%"
              stroke="currentColor"
              strokeWidth="8"
              fill="none"
              strokeLinecap="round"
              className={getScoringTextColor(score)}
              initial={{ strokeDasharray: "0 283" }}
              animate={{ strokeDasharray: `${(score / 100) * 283} 283` }}
              transition={{ duration: 1.5, ease: "easeOut" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <motion.span
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.5, duration: 0.5 }}
              className={cn("text-4xl md:text-5xl font-bold", getScoringTextColor(score))}
            >
              {score}
            </motion.span>
            <span className="text-xs text-muted-foreground mt-1">out of 100</span>
          </div>
        </div>

        {/* Info Section */}
        <div className="flex-1 text-center md:text-left">
          <div className="flex items-center justify-center md:justify-start gap-2 mb-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="text-sm text-muted-foreground">Health Score</span>
          </div>
          
          <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">
            {userName ? `${userName}'s Health Journey` : 'Your Health Journey'}
          </h2>
          
          <div className="flex items-center justify-center md:justify-start gap-3 mb-4">
            <Badge className={cn("text-sm", getScoringBgColor(score), "text-white")}>
              {getScoringLabel(score)}
            </Badge>
            {getTrendText() && (
              <div className="flex items-center gap-1 text-sm text-muted-foreground">
                {getTrendIcon()}
                <span>{getTrendText()}</span>
              </div>
            )}
          </div>

          {/* Category Mini Scores */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            {scores.filter(s => s.category !== 'Overall Health').map((scoreItem) => (
              <div key={scoreItem.category} className="bg-background/60 backdrop-blur-sm rounded-lg p-3 border">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-muted-foreground">{scoreItem.category}</span>
                  {scoreItem.trend === 'up' && <TrendingUp className="h-3 w-3 text-scoring-excellent" />}
                  {scoreItem.trend === 'down' && <TrendingDown className="h-3 w-3 text-scoring-poor" />}
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn("text-lg font-semibold", getScoringTextColor(scoreItem.score))}>
                    {scoreItem.score}%
                  </span>
                  <Progress value={scoreItem.score} className="h-1.5 flex-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
};
