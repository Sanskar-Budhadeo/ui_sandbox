
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertCircle, AlertTriangle, Sparkles, Link as LinkIcon } from 'lucide-react';
import { HealthInsight, CrossAnalysisEffect } from '@/hooks/useCrossAnalysisInsights';
import { Badge } from '@/components/ui/badge';

interface InsightsListProps {
  insights: HealthInsight[];
}

export const InsightsList: React.FC<InsightsListProps> = ({ insights }) => {
  // Function to get the appropriate icon based on insight type
  const getInsightIcon = (type: string) => {
    switch (type) {
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-amber-500" />;
      case 'recommendation':
        return <Sparkles className="h-5 w-5 text-blue-500" />;
      case 'connection':
        return <LinkIcon className="h-5 w-5 text-purple-500" />;
      default:
        return <AlertCircle className="h-5 w-5 text-gray-500" />;
    }
  };

  return (
    <Card className="mb-6">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">Health Insights</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {insights.map((insight, index) => (
            <div key={index} className="p-4 border rounded-lg bg-white">
              <div className="flex items-start gap-3">
                <div className="mt-1">{getInsightIcon(insight.type)}</div>
                <div className="flex-1">
                  <h3 className="font-medium mb-1">{insight.title}</h3>
                  <p className="text-sm text-gray-600">{insight.description}</p>
                  
                  {insight.ingredients && insight.ingredients.length > 0 && (
                    <div className="mt-2">
                      <span className="text-xs text-gray-500">Related Ingredients:</span>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {insight.ingredients.map((ingredient, i) => (
                          <Badge key={i} variant="outline" className="text-xs">
                            {ingredient}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
                  
                  {insight.effects && insight.effects.length > 0 && (
                    <div className="mt-3">
                      <span className="text-xs text-gray-500">Effects:</span>
                      <ul className="mt-1 space-y-1">
                        {insight.effects.map((effect, i) => (
                          <li key={i} className="text-xs flex items-center">
                            <span className={`w-2 h-2 rounded-full inline-block mr-2 
                              ${effect.category === 'positive' ? 'bg-green-500' : 
                                effect.category === 'negative' ? 'bg-red-500' : 'bg-gray-500'}`}></span>
                            <span>{effect.ingredient}: {effect.effect}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  
                  {insight.relatedCategories && insight.relatedCategories.length > 0 && (
                    <div className="mt-2 flex gap-1">
                      {insight.relatedCategories.map((category, i) => (
                        <Badge key={i} className="text-xs">
                          {category}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};
