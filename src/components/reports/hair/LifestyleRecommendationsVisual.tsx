
import React from 'react';
import { LifestyleRecommendation } from '@/types/hair-analysis';
import { Leaf, Utensils, Zap, Sun } from 'lucide-react';

interface LifestyleRecommendationsVisualProps {
  recommendations?: LifestyleRecommendation[];
}

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
    <h2 className="text-2xl font-bold text-gray-800 border-b pb-4 mb-6">{children}</h2>
);

const CategoryIcon = ({ category }: { category: string }) => {
    // All icons are now neutral gray
    switch (category) {
        case 'Diet': return <Utensils className="h-5 w-5 text-gray-500" />;
        case 'Stress Management': return <Zap className="h-5 w-5 text-gray-500" />;
        case 'Styling Habits': return <Leaf className="h-5 w-5 text-gray-500" />;
        case 'Environmental Protection': return <Sun className="h-5 w-5 text-gray-500" />;
        default: return <Leaf className="h-5 w-5 text-gray-500" />;
    }
};

export const LifestyleRecommendationsVisual: React.FC<LifestyleRecommendationsVisualProps> = ({ recommendations }) => {
  if (!recommendations || recommendations.length === 0) {
    return null;
  }

  return (
    <section className="break-inside-avoid">
        <SectionTitle>Lifestyle Recommendations</SectionTitle>
        <div className="space-y-4">
            {recommendations.map((rec, index) => (
                <div key={index} className="p-4 rounded-lg bg-white border border-gray-200 shadow-sm">
                    <div className="flex items-center gap-3 mb-2">
                        <CategoryIcon category={rec.category} />
                        <h4 className="font-semibold text-lg text-gray-800">{rec.category}</h4>
                    </div>
                    <p className="text-gray-700 mb-1">{rec.recommendation}</p>
                    <p className="text-sm text-gray-500 italic">Reason: {rec.reason}</p>
                </div>
            ))}
        </div>
    </section>
  );
};
