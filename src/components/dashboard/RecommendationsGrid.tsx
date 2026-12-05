
import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ProductRecommendations } from './ProductRecommendations';
import { ProductRecommendation } from '@/types/recommendation';

interface RecommendationsGridProps {
  recommendations: ProductRecommendation[];
}

export const RecommendationsGrid: React.FC<RecommendationsGridProps> = ({ recommendations }) => {
  return (
    <Card className="mb-4 lg:mb-6 w-full overflow-hidden">
      <CardHeader className="pb-3 px-4 lg:px-6">
        <CardTitle className="text-base lg:text-lg truncate">Personalized Recommendations</CardTitle>
      </CardHeader>
      <CardContent className="px-4 lg:px-6 pb-4 lg:pb-6">
        <div className="w-full overflow-hidden">
          <ProductRecommendations recommendations={recommendations} />
        </div>
      </CardContent>
    </Card>
  );
};
