
import React from 'react';
import { SkinAnalysis } from '@/types/skin-analysis';
import { Clock } from 'lucide-react';

export const SkinCareRecommendations = ({ analysis }: { analysis: SkinAnalysis }) => {
  const careRecommendations = analysis.care_recommendations || [];
  const dailyCareTips = careRecommendations
    .filter(rec => 
      rec && rec.recommendation && (
        rec.priority >= 6 || 
        rec.recommendation.toLowerCase().includes('daily') || 
        rec.recommendation.toLowerCase().includes('morning') || 
        rec.recommendation.toLowerCase().includes('evening')
      )
    )
    .slice(0, 3)
    .map(rec => rec.recommendation);

  const finalDailyTips = dailyCareTips.length > 0 ? dailyCareTips : ["Use gentle skincare products daily", "Apply sunscreen every morning"];

  return (
    <div className="space-y-2">
      {finalDailyTips.map((tip, index) => (
        <div key={index} className="flex items-start gap-2 text-sm text-muted-foreground">
          <Clock className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" />
          <span>{tip}</span>
        </div>
      ))}
    </div>
  );
};
