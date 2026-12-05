
import React from "react";
import { HairAnalysis } from "@/types/hair-analysis";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, Calendar, Info } from "lucide-react";

interface HairCareRecommendationsProps {
  analysis: HairAnalysis;
}

export const HairCareRecommendations = ({ analysis }: HairCareRecommendationsProps) => {
  // Extract care tips from hair analysis
  const careTips = analysis.care_tips || [];
  const recommendedTreatments = analysis.recommended_treatments || [];
  
  // Categorize recommendations for hair care
  const dailyCareTips = careTips
    .filter(tip => 
      tip.toLowerCase().includes('daily') || 
      tip.toLowerCase().includes('wash') ||
      tip.toLowerCase().includes('shampoo') ||
      tip.toLowerCase().includes('condition')
    )
    .slice(0, 3);
  
  const weeklyTreatmentTips = recommendedTreatments
    .filter(treatment => 
      treatment.toLowerCase().includes('weekly') || 
      treatment.toLowerCase().includes('mask') ||
      treatment.toLowerCase().includes('treatment') ||
      treatment.toLowerCase().includes('oil')
    )
    .slice(0, 3);
  
  const thingsToAvoidTips = careTips
    .filter(tip => 
      tip.toLowerCase().includes('avoid') || 
      tip.toLowerCase().includes('don\'t') ||
      tip.toLowerCase().includes('limit') ||
      tip.toLowerCase().includes('reduce') ||
      tip.toLowerCase().includes('minimize')
    )
    .slice(0, 3);

  // Fallback recommendations if analysis doesn't provide enough data
  const finalDailyTips = dailyCareTips.length >= 2 ? dailyCareTips : [
    "Use a gentle, sulfate-free shampoo",
    "Apply conditioner from mid-length to ends", 
    "Protect hair from heat before styling"
  ];
  
  const finalWeeklyTips = weeklyTreatmentTips.length >= 2 ? weeklyTreatmentTips : [
    "Apply a deep conditioning mask weekly",
    "Use a clarifying shampoo once a week",
    "Trim ends every 6-8 weeks"
  ];
  
  const finalAvoidTips = thingsToAvoidTips.length >= 2 ? thingsToAvoidTips : [
    "Avoid excessive heat styling",
    "Don't brush wet hair aggressively", 
    "Limit chemical processing frequency"
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Clock className="w-5 h-5 text-blue-500" />
            Daily Care
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {finalDailyTips.map((tip, index) => (
              <li key={`daily-${index}`} className="text-sm pl-4 border-l-2 border-blue-400">
                {tip}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Calendar className="w-5 h-5 text-green-500" />
            Weekly Treatments
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {finalWeeklyTips.map((tip, index) => (
              <li key={`weekly-${index}`} className="text-sm pl-4 border-l-2 border-green-400">
                {tip}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg flex items-center gap-2">
            <Info className="w-5 h-5 text-amber-500" />
            Things to Avoid
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2">
            {finalAvoidTips.map((tip, index) => (
              <li key={`avoid-${index}`} className="text-sm pl-4 border-l-2 border-amber-400">
                {tip}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
};
