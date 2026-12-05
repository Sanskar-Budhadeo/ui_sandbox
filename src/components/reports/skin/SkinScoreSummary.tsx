import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { ComprehensiveSkinScores } from "@/types/skin-analysis";
import { getScoringTextColor, getScoringBgColor, getScoringLabel } from "@/components/ui/scoring-colors";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface SkinScoreSummaryProps {
  scores: ComprehensiveSkinScores;
  className?: string;
}

interface ScoreSummaryItem {
  key: keyof ComprehensiveSkinScores;
  label: string;
  category: 'eye_area' | 'texture' | 'pigmentation' | 'aging';
}

export const SkinScoreSummary: React.FC<SkinScoreSummaryProps> = ({
  scores,
  className = ""
}) => {
  const scoreItems: ScoreSummaryItem[] = [
    { key: 'spots', label: 'Spots', category: 'pigmentation' },
    { key: 'wrinkles', label: 'Wrinkles', category: 'aging' },
    { key: 'acne', label: 'Acne', category: 'texture' },
    { key: 'eyebags', label: 'Eyebags', category: 'eye_area' },
    { key: 'redness', label: 'Redness', category: 'texture' },
    { key: 'pores', label: 'Pores', category: 'texture' },
    { key: 'droopy_upper_eyelid', label: 'Upper Eyelid', category: 'eye_area' },
    { key: 'droopy_lower_eyelid', label: 'Lower Eyelid', category: 'eye_area' },
    { key: 'moisture', label: 'Moisture', category: 'texture' },
    { key: 'firmness', label: 'Firmness', category: 'aging' },
    { key: 'radiance', label: 'Radiance', category: 'texture' },
    { key: 'oiliness', label: 'Oiliness', category: 'texture' },
    { key: 'dark_circles', label: 'Dark Circles', category: 'eye_area' },
    { key: 'tear_trough', label: 'Tear Trough', category: 'eye_area' },
    { key: 'texture', label: 'Texture', category: 'texture' }
  ];

  // Calculate category averages
  const categoryAverages = React.useMemo(() => {
    const categories = {
      eye_area: [] as number[],
      texture: [] as number[],
      pigmentation: [] as number[],
      aging: [] as number[]
    };

    scoreItems.forEach(item => {
      const scoreData = scores[item.key];
      if (scoreData?.score !== undefined) {
        categories[item.category].push(scoreData.score);
      }
    });

    return {
      eye_area: categories.eye_area.length > 0 ? Math.round(categories.eye_area.reduce((sum, score) => sum + score, 0) / categories.eye_area.length) : 0,
      texture: categories.texture.length > 0 ? Math.round(categories.texture.reduce((sum, score) => sum + score, 0) / categories.texture.length) : 0,
      pigmentation: categories.pigmentation.length > 0 ? Math.round(categories.pigmentation.reduce((sum, score) => sum + score, 0) / categories.pigmentation.length) : 0,
      aging: categories.aging.length > 0 ? Math.round(categories.aging.reduce((sum, score) => sum + score, 0) / categories.aging.length) : 0
    };
  }, [scores, scoreItems]);

  // Get top 3 concerns (lowest scores)
  const topConcerns = React.useMemo(() => {
    return scoreItems
      .map(item => ({
        ...item,
        score: scores[item.key]?.score || 0
      }))
      .filter(item => item.score > 0)
      .sort((a, b) => a.score - b.score)
      .slice(0, 3);
  }, [scores, scoreItems]);

  // Get top 3 strengths (highest scores)
  const topStrengths = React.useMemo(() => {
    return scoreItems
      .map(item => ({
        ...item,
        score: scores[item.key]?.score || 0
      }))
      .filter(item => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
  }, [scores, scoreItems]);

  const CategorySummary: React.FC<{ title: string; score: number; icon: React.ReactNode }> = ({ title, score, icon }) => (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-2.5 sm:p-3 bg-muted/20 rounded-lg">
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {icon}
        <span className="font-medium text-xs sm:text-sm truncate">{title}</span>
      </div>
      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
        <span className={`font-bold text-sm sm:text-base ${getScoringTextColor(score)}`}>
          {score}
        </span>
        <Badge variant="outline" className={`text-xs whitespace-nowrap ${getScoringBgColor(score)}/20 ${getScoringTextColor(score)}`}>
          {getScoringLabel(score)}
        </Badge>
      </div>
    </div>
  );

  return (
    <Card className={`border-none shadow-xl bg-gradient-to-br from-background to-muted/20 overflow-hidden ${className}`}>
      <CardHeader className="px-3 py-4 sm:px-6 sm:py-5">
        <CardTitle className="text-category-skin text-base sm:text-lg">Skin Health Summary</CardTitle>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Overview of your skin condition across key categories
        </p>
      </CardHeader>
      
      <CardContent className="px-3 py-4 sm:px-6 sm:py-5 space-y-4 sm:space-y-6">
        {/* Category Averages */}
        <div className="space-y-2 sm:space-y-3">
          <h3 className="font-semibold text-foreground text-sm sm:text-base">Category Overview</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
            <CategorySummary 
              title="Eye Area" 
              score={categoryAverages.eye_area} 
              icon={<div className="w-2 h-2 rounded-full bg-category-cosmetic"></div>}
            />
            <CategorySummary 
              title="Texture & Quality" 
              score={categoryAverages.texture} 
              icon={<div className="w-2 h-2 rounded-full bg-category-skin"></div>}
            />
            <CategorySummary 
              title="Pigmentation" 
              score={categoryAverages.pigmentation} 
              icon={<div className="w-2 h-2 rounded-full bg-category-medicine"></div>}
            />
            <CategorySummary 
              title="Aging Signs" 
              score={categoryAverages.aging} 
              icon={<div className="w-2 h-2 rounded-full bg-category-hair"></div>}
            />
          </div>
        </div>

        {/* Top Concerns */}
        <div className="space-y-2 sm:space-y-3">
          <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm sm:text-base">
            <TrendingDown className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-scoring-poor flex-shrink-0" />
            Areas for Improvement
          </h3>
          <div className="space-y-2">
            {topConcerns.map((concern, index) => (
              <motion.div
                key={concern.key}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center justify-between gap-2 p-2 bg-scoring-poor/5 rounded border-l-2 border-scoring-poor"
              >
                <span className="text-xs sm:text-sm font-medium truncate flex-1 min-w-0">{concern.label}</span>
                <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                  <Progress value={concern.score} className="w-12 sm:w-16 h-1.5 sm:h-2" />
                  <span className="text-xs sm:text-sm font-bold text-scoring-poor w-6 sm:w-8 text-right">
                    {concern.score}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Top Strengths */}
        <div className="space-y-2 sm:space-y-3">
          <h3 className="font-semibold text-foreground flex items-center gap-2 text-sm sm:text-base">
            <TrendingUp className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-scoring-excellent flex-shrink-0" />
            Your Skin Strengths
          </h3>
          <div className="space-y-2">
            {topStrengths.map((strength, index) => (
              <motion.div
                key={strength.key}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center justify-between gap-2 p-2 bg-scoring-excellent/5 rounded border-l-2 border-scoring-excellent"
              >
                <span className="text-xs sm:text-sm font-medium truncate flex-1 min-w-0">{strength.label}</span>
                <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                  <Progress value={strength.score} className="w-12 sm:w-16 h-1.5 sm:h-2" />
                  <span className="text-xs sm:text-sm font-bold text-scoring-excellent w-6 sm:w-8 text-right">
                    {strength.score}
                  </span>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};