
import React from 'react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from 'react-router-dom';

interface AnalysisItem {
  id: string;
  category: string;
  title: string;
  date: string;
  key_insights: string[];
}

interface CrossAnalysisCardProps {
  title: string;
  description: string;
  analyses: AnalysisItem[];
  className?: string;
  shared_ingredients?: string[];
  recommendations?: string[];
}

export const CrossAnalysisCard = ({ 
  title, 
  description, 
  analyses,
  className,
  shared_ingredients = [],
  recommendations = []
}: CrossAnalysisCardProps) => {
  // Helper function to get category-specific classes
  const getCategoryClass = (category: string) => {
    switch(category.toLowerCase()) {
      case 'medicine': return 'bg-medicine-light border-medicine-primary/20';
      case 'cosmetic': return 'bg-cosmetic-light border-cosmetic-primary/20';
      case 'skin': return 'bg-skin-light border-skin-primary/20';
      case 'hair': return 'bg-hair-light border-hair-primary/20';
      default: return 'bg-neutral-light border-gray-200';
    }
  };

  return (
    <Card className={`overflow-hidden ${className}`}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Analysis Items */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-gray-500">Connected Analyses</h3>
          <div className="space-y-2">
            {analyses.map((item) => (
              <Link to={`/reports/${item.id}`} key={item.id}>
                <div className={`p-3 rounded-md border ${getCategoryClass(item.category)}`}>
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-medium">{item.title}</h4>
                      <p className="text-xs text-gray-500">{item.date}</p>
                    </div>
                    <Badge className={`${item.category.toLowerCase() === 'medicine' ? 'bg-medicine-primary' : 
                                        item.category.toLowerCase() === 'cosmetic' ? 'bg-cosmetic-primary' : 
                                        item.category.toLowerCase() === 'skin' ? 'bg-skin-primary' : 
                                        'bg-hair-primary'}`}>
                      {item.category}
                    </Badge>
                  </div>
                  <div className="mt-2 space-y-1">
                    {item.key_insights.map((insight, idx) => (
                      <p key={idx} className="text-xs text-gray-600">• {insight}</p>
                    ))}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
        
        {/* Shared Ingredients */}
        {shared_ingredients.length > 0 && (
          <div className="pt-2">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Common Ingredients</h3>
            <div className="flex flex-wrap gap-2">
              {shared_ingredients.map((ingredient, idx) => (
                <Badge key={idx} variant="outline" className="bg-gray-50">
                  {ingredient}
                </Badge>
              ))}
            </div>
          </div>
        )}
        
        {/* Recommendations */}
        {recommendations.length > 0 && (
          <div className="pt-2">
            <h3 className="text-sm font-medium text-gray-500 mb-2">Personalized Recommendations</h3>
            <ul className="space-y-1">
              {recommendations.map((rec, idx) => (
                <li key={idx} className="text-sm">• {rec}</li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
