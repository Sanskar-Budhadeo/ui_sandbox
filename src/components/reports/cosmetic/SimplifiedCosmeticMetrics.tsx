import React from 'react';
import { CosmeticScoreCard } from './CosmeticScoreCard';
import { Shield, Droplets, Leaf, Calendar } from 'lucide-react';

interface SimplifiedCosmeticMetricsProps {
  skinSafetyIndex: number;
  comedogenicRating: number;
  environmentalScore: number;
  shelfLifeStability: number;
  explanations?: {
    skin_safety_explanation?: string;
    comedogenic_explanation?: string;
    environmental_explanation?: string;
    shelf_life_explanation?: string;
  };
}

export const SimplifiedCosmeticMetrics: React.FC<SimplifiedCosmeticMetricsProps> = ({
  skinSafetyIndex,
  comedogenicRating,
  environmentalScore,
  shelfLifeStability,
  explanations
}) => {
  const metrics = [
    {
      title: "Skin Safety",
      score: skinSafetyIndex,
      icon: <Shield className="w-4 h-4 text-blue-600" />,
      explanation: explanations?.skin_safety_explanation,
      type: 'safety' as const
    },
    {
      title: "Pore Clogging Risk",
      score: comedogenicRating,
      icon: <Droplets className="w-4 h-4 text-purple-600" />,
      explanation: explanations?.comedogenic_explanation,
      type: 'comedogenic' as const
    },
    {
      title: "Environmental Impact",
      score: environmentalScore,
      icon: <Leaf className="w-4 h-4 text-green-600" />,
      explanation: explanations?.environmental_explanation,
      type: 'environmental' as const
    },
    {
      title: "Product Stability",
      score: shelfLifeStability,
      icon: <Calendar className="w-4 h-4 text-orange-600" />,
      explanation: explanations?.shelf_life_explanation,
      type: 'shelf_life' as const
    }
  ];

  return (
    <div className="space-y-2 sm:space-y-3">
      <h3 className="text-sm sm:text-base font-semibold text-gray-900 mb-2 sm:mb-3">Product Metrics</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2 sm:gap-3">
        {metrics.map((metric, index) => (
          <CosmeticScoreCard
            key={index}
            title={metric.title}
            score={metric.score}
            icon={metric.icon}
            explanation={metric.explanation}
            type={metric.type}
          />
        ))}
      </div>
    </div>
  );
};