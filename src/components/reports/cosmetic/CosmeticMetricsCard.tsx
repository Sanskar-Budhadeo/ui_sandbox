
import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { ScoreRangeIndicator } from "@/components/ui/ScoreRangeIndicator";
import { Badge } from "@/components/ui/badge";
import { 
  Shield, 
  Droplets, 
  AlertTriangle, 
  Leaf,
  TrendingUp,
  Clock
} from "lucide-react";

interface CosmeticMetricsCardProps {
  skinSafetyIndex: number;
  comedogenicRating: number;
  environmentalScore: number;
  shelfLifeStability: number;
}

export const CosmeticMetricsCard: React.FC<CosmeticMetricsCardProps> = ({
  skinSafetyIndex,
  comedogenicRating,
  environmentalScore,
  shelfLifeStability
}) => {
  const getComedogenicLevel = (rating: number) => {
    if (rating <= 1) return { label: 'Very Low', color: 'bg-emerald-100 text-emerald-700' };
    if (rating <= 2) return { label: 'Low', color: 'bg-green-100 text-green-700' };
    if (rating <= 3) return { label: 'Moderate', color: 'bg-amber-100 text-amber-700' };
    if (rating <= 4) return { label: 'High', color: 'bg-orange-100 text-orange-700' };
    return { label: 'Very High', color: 'bg-red-100 text-red-700' };
  };

  const metrics = [
    {
      icon: Shield,
      label: "Skin Safety",
      value: skinSafetyIndex,
      metricType: "skin_safety",
      description: "Overall safety for skin contact",
    },
    {
      icon: Droplets,
      label: "Pore Clogging Risk",
      value: comedogenicRating,
      metricType: "comedogenic",
      isRating: true,
      description: "Likelihood of blocking pores",
    },
    {
      icon: Leaf,
      label: "Environmental Impact",
      value: environmentalScore,
      metricType: "environmental",
      description: "Eco-friendliness score",
    },
    {
      icon: Clock,
      label: "Shelf Life",
      value: shelfLifeStability,
      metricType: "shelf_life",
      isMonths: true,
      description: "Expected stability duration",
    }
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 lg:gap-3 mb-3 sm:mb-4"
    >
      {metrics.map((metric, index) => {
        const Icon = metric.icon;
        const comedogenicLevel = metric.isRating ? getComedogenicLevel(metric.value) : null;
        
        // Check if the value is missing or invalid
        const isDataMissing = metric.value === undefined || metric.value === null || 
          (typeof metric.value === 'number' && (isNaN(metric.value) || metric.value < 0));
        
        return (
          <motion.div
            key={metric.label}
      whileHover={{ y: -1, scale: 1.005 }}
      transition={{ duration: 0.2 }}
      className="w-full"
    >
            <Card className="border-none shadow-md bg-white hover:shadow-lg transition-all duration-300 cursor-pointer group overflow-hidden relative h-full min-h-[90px] lg:min-h-[80px]">
              <CardContent className="p-2 lg:p-3 relative h-full flex flex-col">
                {/* Desktop Horizontal Layout */}
                <div className="hidden lg:flex items-center gap-2 mb-1">
                  <motion.div 
                    className="p-2 bg-gray-800 rounded-lg shadow-md group-hover:scale-105 transition-transform flex-shrink-0"
                    whileHover={{ rotate: 5 }}
                  >
                    <Icon className="h-4 w-4 text-white" />
                  </motion.div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-600 leading-tight">{metric.label}</p>
                  </div>
                </div>
                
                {/* Mobile Vertical Layout */}
                <div className="flex lg:hidden items-center justify-between mb-2">
                  <motion.div 
                    className="p-2 sm:p-3 bg-gray-800 rounded-lg shadow-md group-hover:scale-105 transition-transform flex-shrink-0"
                    whileHover={{ rotate: 5 }}
                  >
                    <Icon className="h-4 w-4 sm:h-5 sm:w-5 text-white" />
                  </motion.div>
                  <div className="text-right flex-1 ml-2 min-w-0">
                    <p className="text-xs sm:text-sm font-semibold text-gray-600 leading-tight">{metric.label}</p>
                  </div>
                </div>

                {/* Enhanced Score Display with Range Indicators */}
                <div className="flex-1 flex flex-col justify-between">
                  {isDataMissing ? (
                    <p className="text-xs sm:text-sm text-gray-500 italic">Data not found</p>
                  ) : metric.isRating ? (
                    <div className="space-y-2">
                      <div className="flex justify-end">
                        <Badge className={`text-xs sm:text-sm px-2 py-1 ${comedogenicLevel?.color}`}>
                          {metric.value}/5
                        </Badge>
                      </div>
                      <ScoreRangeIndicator
                        score={metric.value}
                        category="cosmetic"
                        metricType={metric.metricType}
                        variant="compact"
                        showProgress={false}
                        showDescription={true}
                      />
                    </div>
                  ) : metric.isMonths ? (
                    <div className="space-y-2">
                      <div className="flex justify-end">
                        <p className="text-lg sm:text-xl lg:text-2xl font-bold text-gray-900">{metric.value}m</p>
                      </div>
                      <ScoreRangeIndicator
                        score={metric.value}
                        category="cosmetic"
                        metricType={metric.metricType}
                        variant="compact"
                        showProgress={true}
                      />
                    </div>
                  ) : (
                    <ScoreRangeIndicator
                      score={metric.value}
                      category="cosmetic"
                      metricType={metric.metricType}
                      variant="compact"
                      showProgress={true}
                      showDescription={true}
                    />
                  )}
                  
                  {/* Description */}
                  <div className="mt-auto pt-2">
                    <p className="text-xs text-gray-600 font-medium leading-tight line-clamp-2">{metric.description}</p>
                    
                    {!isDataMissing && metric.isRating && comedogenicLevel && (
                      <p className="text-xs text-gray-500 mt-1 sm:mt-2">Risk Level: {comedogenicLevel.label}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        );
      })}
    </motion.div>
  );
};
