
import React from "react";
import { SkinAnalysis } from "@/types/skin-analysis";
import { Clock, Calendar, Info } from "lucide-react";

interface CareRecommendationsProps {
  analysis: SkinAnalysis;
}

export const CareRecommendations = ({ analysis }: CareRecommendationsProps) => {
  // Process care recommendations from the database
  const careRecommendations = analysis.care_recommendations || [];
  
  // Use less restrictive filtering to get more real data
  const dailyCareTips = careRecommendations
    .filter(rec => 
      rec && rec.recommendation && (
        rec.priority >= 6 || // Lower threshold for high priority
        rec.recommendation.toLowerCase().includes('daily') || 
        rec.recommendation.toLowerCase().includes('morning') ||
        rec.recommendation.toLowerCase().includes('evening') ||
        rec.recommendation.toLowerCase().includes('cleanser') ||
        rec.recommendation.toLowerCase().includes('moisturizer') ||
        rec.recommendation.toLowerCase().includes('spf') ||
        rec.recommendation.toLowerCase().includes('sunscreen') ||
        rec.recommendation.toLowerCase().includes('wash') ||
        rec.recommendation.toLowerCase().includes('apply')
      )
    )
    .slice(0, 4) // Get more recommendations
    .map(rec => rec.recommendation);
  
  const weeklyTreatmentTips = careRecommendations
    .filter(rec => 
      rec && rec.recommendation && (
        (rec.priority >= 4 && rec.priority < 6) ||
        rec.recommendation.toLowerCase().includes('weekly') || 
        rec.recommendation.toLowerCase().includes('treatment') ||
        rec.recommendation.toLowerCase().includes('mask') ||
        rec.recommendation.toLowerCase().includes('exfoliat') ||
        rec.recommendation.toLowerCase().includes('serum') ||
        rec.recommendation.toLowerCase().includes('once') ||
        rec.recommendation.toLowerCase().includes('twice')
      )
    )
    .slice(0, 4)
    .map(rec => rec.recommendation);
  
  const thingsToAvoidTips = careRecommendations
    .filter(rec => 
      rec && rec.recommendation && (
        rec.priority < 4 ||
        rec.recommendation.toLowerCase().includes('avoid') || 
        rec.recommendation.toLowerCase().includes('don\'t') ||
        rec.recommendation.toLowerCase().includes('limit') ||
        rec.recommendation.toLowerCase().includes('reduce') ||
        rec.recommendation.toLowerCase().includes('minimize') ||
        rec.recommendation.toLowerCase().includes('stop') ||
        rec.recommendation.toLowerCase().includes('prevent')
      )
    )
    .slice(0, 4)
    .map(rec => rec.recommendation);

  // Only use minimal fallbacks if we have very few recommendations from database
  const finalDailyTips = dailyCareTips.length >= 1 ? dailyCareTips : [
    "Use gentle skincare products daily",
    "Apply sunscreen every morning",
    "Cleanse face morning and evening"
  ].slice(0, 3);
  
  const finalWeeklyTips = weeklyTreatmentTips.length >= 1 ? weeklyTreatmentTips : [
    "Apply hydrating mask weekly",
    "Gentle exfoliation once per week",
    "Deep moisturizing treatment"
  ].slice(0, 3);
  
  const finalAvoidTips = thingsToAvoidTips.length >= 1 ? thingsToAvoidTips : [
    "Avoid harsh scrubbing",
    "Limit sun exposure without protection",
    "Don't skip moisturizer"
  ].slice(0, 3);

  const recommendationSections = [
    {
      title: "Daily Care",
      icon: Clock,
      tips: finalDailyTips,
    },
    {
      title: "Weekly Treatments",
      icon: Calendar,
      tips: finalWeeklyTips,
    },
    {
      title: "Things to Avoid",
      icon: Info,
      tips: finalAvoidTips,
    },
  ];

  return (
    <div className="space-y-4">
      {recommendationSections.map((section) =>
        section.tips.length > 0 ? (
          <div key={section.title}>
            <h3 className="text-md font-semibold mb-2 flex items-center gap-2 text-foreground">
              <section.icon className="w-5 h-5 text-muted-foreground" />
              {section.title}
            </h3>
            <ul className="space-y-1.5 list-disc pl-5 text-sm text-muted-foreground marker:text-muted/50">
              {section.tips.map((tip, index) => (
                <li key={`${section.title}-${index}`}>{tip}</li>
              ))}
            </ul>
          </div>
        ) : null
      )}
    </div>
  );
};
