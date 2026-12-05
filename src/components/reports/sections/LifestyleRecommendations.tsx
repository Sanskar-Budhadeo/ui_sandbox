
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HeartPulse, Utensils, Dumbbell, Moon, Droplet, Sparkles, TrendingUp } from "lucide-react";
import { LifestyleRecommendations as LifestyleRecommendationsType } from "@/types/skin-analysis";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface LifestyleRecommendationsProps {
  lifestyleData?: LifestyleRecommendationsType;
}

export const LifestyleRecommendations: React.FC<LifestyleRecommendationsProps> = ({
  lifestyleData,
}) => {
  const { isMobile } = useMobileDetection();

  if (!lifestyleData) {
    return (
      <Card className={`${isMobile ? 'border-none shadow-xl bg-white/95 backdrop-blur-xl' : 'border-2 border-skin-primary/20 shadow-xl bg-gradient-to-br from-white to-skin-light/20'}`}>
        <CardHeader className={`${isMobile ? 'bg-gradient-to-r from-skin-primary/15 to-green-500/10 py-4 px-5' : 'bg-gradient-to-r from-skin-primary/10 to-green-500/5 py-6 px-8'} border-b border-skin-primary/15`}>
          <CardTitle className={`${isMobile ? 'text-lg' : 'text-xl'} text-skin-primary font-bold flex items-center gap-3`}>
            <div className={`${isMobile ? 'p-2.5' : 'p-3'} bg-skin-primary/15 rounded-2xl shadow-lg`}>
              <HeartPulse className={`${isMobile ? 'h-5 w-5' : 'h-6 w-6'}`} />
            </div>
            <div>
              <div className={`${isMobile ? 'text-lg' : 'text-xl'} font-bold text-skin-primary`}>Lifestyle Recommendations</div>
              <p className={`${isMobile ? 'text-xs' : 'text-sm'} text-gray-600 font-normal mt-1`}>
                Holistic wellness guidance
              </p>
            </div>
          </CardTitle>
        </CardHeader>
        <CardContent className={`${isMobile ? 'p-5' : 'p-8'}`}>
          <div className="text-center py-8">
            <div className="p-4 bg-gray-50 rounded-2xl inline-block mb-4">
              <Sparkles className="h-8 w-8 text-gray-400" />
            </div>
            <p className="text-gray-500 italic">No lifestyle recommendations available at this time.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const categories = [
    {
      title: "Nutrition & Diet",
      icon: Utensils,
      recommendations: Array.isArray(lifestyleData.diet) ? lifestyleData.diet : [],
      gradient: "from-green-500 via-emerald-500 to-teal-500",
      bgColor: "bg-gradient-to-br from-green-50 to-emerald-50",
      textColor: "text-green-700",
      borderColor: "border-green-200",
      accentColor: "text-green-600",
      description: "Foods and nutrients for healthy skin"
    },
    {
      title: "Exercise & Activity",
      icon: Dumbbell,
      recommendations: Array.isArray(lifestyleData.exercise) ? lifestyleData.exercise : [],
      gradient: "from-blue-500 via-indigo-500 to-purple-500",
      bgColor: "bg-gradient-to-br from-blue-50 to-indigo-50",
      textColor: "text-blue-700",
      borderColor: "border-blue-200",
      accentColor: "text-blue-600",
      description: "Physical activities for better circulation"
    },
    {
      title: "Sleep & Recovery",
      icon: Moon,
      recommendations: Array.isArray(lifestyleData.sleep) ? lifestyleData.sleep : [],
      gradient: "from-purple-500 via-violet-500 to-indigo-500",
      bgColor: "bg-gradient-to-br from-purple-50 to-violet-50",
      textColor: "text-purple-700",
      borderColor: "border-purple-200",
      accentColor: "text-purple-600",
      description: "Rest patterns for skin regeneration"
    },
    {
      title: "Stress Management",
      icon: HeartPulse,
      recommendations: Array.isArray(lifestyleData.stress_management) ? lifestyleData.stress_management : [],
      gradient: "from-rose-500 via-pink-500 to-red-500",
      bgColor: "bg-gradient-to-br from-rose-50 to-pink-50",
      textColor: "text-rose-700",
      borderColor: "border-rose-200",
      accentColor: "text-rose-600",
      description: "Techniques to reduce stress-related skin issues"
    },
    {
      title: "Hydration",
      icon: Droplet,
      recommendations: Array.isArray(lifestyleData.hydration) ? lifestyleData.hydration : [],
      gradient: "from-cyan-500 via-sky-500 to-blue-500",
      bgColor: "bg-gradient-to-br from-cyan-50 to-sky-50",
      textColor: "text-cyan-700",
      borderColor: "border-cyan-200",
      accentColor: "text-cyan-600",
      description: "Optimal hydration for skin health"
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <Card className={`${isMobile ? 'border-none shadow-xl bg-white/95 backdrop-blur-xl' : 'border-2 border-skin-primary/20 shadow-xl bg-gradient-to-br from-white to-skin-light/20'} overflow-hidden`}>
        <CardHeader className={`${isMobile ? 'bg-gradient-to-r from-skin-primary/15 to-green-500/10 py-4 px-5' : 'bg-gradient-to-r from-skin-primary/10 to-green-500/5 py-6 px-8'} border-b border-skin-primary/15`}>
          <CardTitle className={`${isMobile ? 'text-lg' : 'text-xl'} text-skin-primary font-bold flex items-center gap-3`}>
            <motion.div 
              className={`${isMobile ? 'p-2.5' : 'p-3'} bg-skin-primary/15 rounded-2xl shadow-lg`}
              whileHover={{ scale: 1.1 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              <HeartPulse className={`${isMobile ? 'h-5 w-5' : 'h-6 w-6'}`} />
            </motion.div>
            <div>
              <div className={`${isMobile ? 'text-lg' : 'text-xl'} font-bold text-skin-primary`}>Lifestyle Recommendations</div>
              <p className={`${isMobile ? 'text-xs' : 'text-sm'} text-gray-600 font-normal mt-1`}>
                Holistic wellness guidance for optimal skin health
              </p>
            </div>
          </CardTitle>
        </CardHeader>
        
        <CardContent className={`${isMobile ? 'p-5' : 'p-8'}`}>
          <div className={`space-y-${isMobile ? '5' : '8'}`}>
            {categories.map((category, categoryIndex) => {
              const Icon = category.icon;
              
              if (!category.recommendations || category.recommendations.length === 0) {
                return null;
              }
              
              return (
                <motion.div
                  key={categoryIndex}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: categoryIndex * 0.1, duration: 0.5 }}
                  className="group"
                >
                  {/* Category Header */}
                  <div className={`flex items-center gap-${isMobile ? '3' : '4'} mb-${isMobile ? '4' : '6'}`}>
                    <div className={`${isMobile ? 'p-2.5' : 'p-3'} bg-gradient-to-r ${category.gradient} rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-300`}>
                      <Icon className={`${isMobile ? 'h-4 w-4' : 'h-6 w-6'} text-white`} />
                    </div>
                    <div className="flex-1">
                      <h3 className={`font-bold ${category.accentColor} ${isMobile ? 'text-base' : 'text-lg'}`}>{category.title}</h3>
                      <p className={`${isMobile ? 'text-xs' : 'text-sm'} text-gray-500 ${isMobile ? 'leading-tight' : ''}`}>{category.description}</p>
                    </div>
                    <Badge variant="outline" className={`${category.accentColor} border-current ${isMobile ? 'text-[10px] px-2 py-1' : 'text-sm px-3 py-1'}`}>
                      {category.recommendations.length} tips
                    </Badge>
                  </div>
                  
                  {/* Recommendations Grid */}
                  <div className={`grid grid-cols-1 gap-${isMobile ? '3' : '4'} ${isMobile ? 'mb-5' : 'mb-8'}`}>
                    {category.recommendations.map((rec, recIndex) => (
                      <motion.div
                        key={recIndex}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.05 * recIndex, duration: 0.3 }}
                        className={`relative ${isMobile ? 'p-4' : 'p-5'} rounded-2xl border-2 ${category.borderColor} ${category.bgColor} shadow-lg hover:shadow-xl transition-all duration-300 group/item`}
                      >
                        <div className="flex items-start gap-3">
                          <div className={`${isMobile ? 'p-1.5' : 'p-2'} bg-gradient-to-r ${category.gradient} rounded-xl shadow-md group-hover/item:scale-110 transition-transform duration-200 flex-shrink-0`}>
                            <TrendingUp className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'} text-white`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={`${isMobile ? 'text-sm' : 'text-base'} ${category.textColor} leading-relaxed font-medium`}>
                              {rec}
                            </p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              );
            })}
            
            {/* Summary Card */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4, duration: 0.5 }}
              className={`${isMobile ? 'mt-5 p-4' : 'mt-8 p-6'} bg-gradient-to-r from-skin-primary/10 via-cyan-50/50 to-green-50/50 rounded-2xl border-2 border-skin-primary/20 shadow-lg`}
            >
              <div className={`flex items-center gap-${isMobile ? '3' : '4'} ${isMobile ? 'mb-3' : 'mb-4'}`}>
                <div className={`${isMobile ? 'p-2' : 'p-3'} bg-skin-primary/15 rounded-2xl shadow-md`}>
                  <Sparkles className={`${isMobile ? 'h-4 w-4' : 'h-5 w-5'} text-skin-primary`} />
                </div>
                <h4 className={`${isMobile ? 'text-sm' : 'text-lg'} font-bold text-skin-primary`}>Holistic Approach</h4>
              </div>
              <p className={`${isMobile ? 'text-sm' : 'text-base'} text-gray-700 leading-relaxed`}>
                Combining proper <span className="font-bold text-green-600 bg-green-50 px-2 py-1 rounded">nutrition</span>, 
                regular <span className="font-bold text-blue-600 bg-blue-50 px-2 py-1 rounded">exercise</span>, 
                quality <span className="font-bold text-purple-600 bg-purple-50 px-2 py-1 rounded">sleep</span>, 
                and effective <span className="font-bold text-rose-600 bg-rose-50 px-2 py-1 rounded">stress management</span> 
                creates the foundation for healthy, radiant skin.
              </p>
            </motion.div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
