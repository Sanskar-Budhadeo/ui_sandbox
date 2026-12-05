
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { HairAnalysis } from "@/types/hair-analysis";
import { Crown, Sparkles, TrendingUp } from "lucide-react";

interface PremiumInsightsProps {
  analysis: HairAnalysis;
}

export const PremiumInsights = ({ analysis }: PremiumInsightsProps) => {
  const premiumInsights = analysis.premium_insights;
  
  if (!premiumInsights || typeof premiumInsights !== 'object') {
    return null;
  }

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-hair-light via-white to-amber-50/30">
      <CardHeader className="bg-gradient-to-r from-hair-primary to-amber-600 text-white border-b">
        <CardTitle className="flex items-center gap-2">
          <Crown className="h-5 w-5" />
          Premium Insights
          <Badge variant="outline" className="border-white/50 text-white ml-auto">
            Advanced Analysis
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="space-y-6">
          {premiumInsights.genetic_predisposition && (
            <div className="p-4 bg-hair-light rounded-lg">
              <h4 className="font-semibold text-hair-primary mb-2 flex items-center gap-2">
                <Sparkles className="h-4 w-4" />
                Genetic Predisposition
              </h4>
              <p className="text-sm text-gray-700">{premiumInsights.genetic_predisposition}</p>
            </div>
          )}
          
          {premiumInsights.long_term_prognosis && (
            <div className="p-4 bg-hair-light rounded-lg">
              <h4 className="font-semibold text-hair-primary mb-2 flex items-center gap-2">
                <TrendingUp className="h-4 w-4" />
                Long-term Prognosis
              </h4>
              <p className="text-sm text-gray-700">{premiumInsights.long_term_prognosis}</p>
            </div>
          )}
          
          {premiumInsights.professional_recommendations && (
            <div className="p-4 bg-hair-light rounded-lg">
              <h4 className="font-semibold text-hair-primary mb-2">Professional Recommendations</h4>
              <p className="text-sm text-gray-700">{premiumInsights.professional_recommendations}</p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
