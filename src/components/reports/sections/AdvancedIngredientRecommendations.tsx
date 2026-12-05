
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FlaskConical, Clock, LineChart } from "lucide-react";
import { IngredientExplanation } from "@/types/skin-analysis";
import { Progress } from "@/components/ui/progress";

interface AdvancedIngredientRecommendationsProps {
  ingredientData?: IngredientExplanation[];
}

export const AdvancedIngredientRecommendations: React.FC<AdvancedIngredientRecommendationsProps> = ({
  ingredientData,
}) => {
  if (!ingredientData || ingredientData.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-blue-500" />
            Advanced Ingredient Recommendations
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-500 italic">No advanced ingredient data available.</p>
        </CardContent>
      </Card>
    );
  }

  const getEfficacyColor = (score: number): string => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-teal-500";
    if (score >= 40) return "bg-yellow-500";
    if (score >= 20) return "bg-orange-500";
    return "bg-red-500";
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-blue-500" />
          Advanced Ingredient Recommendations
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {ingredientData.map((ingredient, index) => (
          <div key={index} className="p-4 bg-blue-50 rounded-lg space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between">
              <h4 className="font-semibold text-blue-800">{ingredient.ingredient}</h4>
              <div className="flex items-center gap-2 text-sm">
                <Clock className="h-3 w-3 text-blue-500" />
                <span className="text-blue-700">{ingredient.application_time}</span>
              </div>
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-600">Efficacy Rating:</span>
                <span className="font-medium">
                  {ingredient.efficacy}%
                </span>
              </div>
              <Progress
                value={ingredient.efficacy}
                className="h-1.5"
                indicatorClassName={getEfficacyColor(ingredient.efficacy)}
              />
            </div>
            
            <div>
              <h5 className="text-sm font-medium text-blue-700 mb-1">How It Works</h5>
              <p className="text-sm text-gray-700">{ingredient.mechanism}</p>
            </div>
            
            <div>
              <h5 className="text-sm font-medium text-blue-700 mb-1">Timeline for Results</h5>
              <p className="text-sm text-gray-700">{ingredient.timeline}</p>
            </div>
            
            {ingredient.interactions && ingredient.interactions.length > 0 && (
              <div>
                <h5 className="text-sm font-medium text-blue-700 mb-1">Interactions</h5>
                <ul className="text-sm text-gray-700 list-disc pl-5 space-y-1">
                  {ingredient.interactions.map((interaction, idx) => (
                    <li key={idx}>{interaction}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
};
