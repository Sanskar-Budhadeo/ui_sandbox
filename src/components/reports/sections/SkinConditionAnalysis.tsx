
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SkinAnalysis } from "@/components/reports/types";
import { Eye, Palette, Target, Shield, TrendingUp, Sparkles, Activity } from "lucide-react";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface SkinConditionAnalysisProps {
  analysis: SkinAnalysis;
}

export const SkinConditionAnalysis: React.FC<SkinConditionAnalysisProps> = ({ analysis }) => {
  const { isMobile } = useMobileDetection();

  // Safety checks with defaults for nested objects
  const skinTone = analysis.skin_tone || { 
    base: "Not available", 
    undertone: "Not available", 
    evenness: "Not available" 
  };

  const skinTexture = analysis.skin_texture || { 
    smoothness: "Not available", 
    roughness: "Not available", 
    firmness: "Not available" 
  };

  const poreAnalysis = analysis.pore_analysis || { 
    size: "Not available", 
    distribution: "Not available", 
    congestion: "Not available" 
  };

  // Convert text values to numeric scores for better visualization
  const getScoreFromText = (value: string): number => {
    const lowerValue = value.toLowerCase();
    if (lowerValue.includes('excellent') || lowerValue.includes('very good')) return 95;
    if (lowerValue.includes('good') || lowerValue.includes('smooth')) return 80;
    if (lowerValue.includes('moderate') || lowerValue.includes('normal')) return 65;
    if (lowerValue.includes('fair') || lowerValue.includes('rough')) return 45;
    if (lowerValue.includes('poor') || lowerValue.includes('very rough')) return 25;
    return 50; // default
  };

  const conditionSections = [
    {
      title: "Skin Tone Analysis",
      icon: Palette,
      gradient: "from-purple-500 via-pink-500 to-rose-500",
      bgGradient: "from-purple-50 via-pink-50 to-rose-50",
      borderColor: "border-purple-200",
      accentColor: "text-purple-600",
      data: [
        { label: "Base Tone", value: skinTone.base, score: getScoreFromText(skinTone.base) },
        { label: "Undertone", value: skinTone.undertone, score: getScoreFromText(skinTone.undertone) },
        { label: "Evenness", value: skinTone.evenness, score: getScoreFromText(skinTone.evenness) }
      ]
    },
    {
      title: "Texture Profile",
      icon: Target,
      gradient: "from-blue-500 via-cyan-500 to-teal-500",
      bgGradient: "from-blue-50 via-cyan-50 to-teal-50",
      borderColor: "border-blue-200",
      accentColor: "text-blue-600",
      data: [
        { label: "Smoothness", value: skinTexture.smoothness, score: getScoreFromText(skinTexture.smoothness) },
        { label: "Roughness", value: skinTexture.roughness, score: 100 - getScoreFromText(skinTexture.roughness) },
        { label: "Firmness", value: skinTexture.firmness, score: getScoreFromText(skinTexture.firmness) }
      ]
    },
    {
      title: "Pore Assessment",
      icon: Eye,
      gradient: "from-emerald-500 via-green-500 to-lime-500",
      bgGradient: "from-emerald-50 via-green-50 to-lime-50",
      borderColor: "border-emerald-200",
      accentColor: "text-emerald-600",
      data: [
        { label: "Pore Size", value: poreAnalysis.size, score: 100 - getScoreFromText(poreAnalysis.size) },
        { label: "Distribution", value: poreAnalysis.distribution, score: getScoreFromText(poreAnalysis.distribution) },
        { label: "Congestion", value: poreAnalysis.congestion, score: 100 - getScoreFromText(poreAnalysis.congestion) }
      ]
    },
    {
      title: "Barrier Health",
      icon: Shield,
      gradient: "from-amber-500 via-orange-500 to-red-500",
      bgGradient: "from-amber-50 via-orange-50 to-red-50",
      borderColor: "border-amber-200",
      accentColor: "text-amber-600",
      data: [
        { label: "Barrier Strength", value: analysis.barrier_strength || "Not assessed", score: getScoreFromText(analysis.barrier_strength || "moderate") },
        { label: "Sensitivity", value: analysis.sensitivity_level || "Not assessed", score: 100 - getScoreFromText(analysis.sensitivity_level || "normal") },
        { label: "Protection", value: "Moderate", score: 65 }
      ]
    }
  ];

  const getScoreColor = (score: number) => {
    if (score >= 80) return "bg-green-500";
    if (score >= 60) return "bg-blue-500";
    if (score >= 40) return "bg-yellow-500";
    return "bg-red-500";
  };

  const getScoreTextColor = (score: number) => {
    if (score >= 80) return "text-green-700";
    if (score >= 60) return "text-blue-700";
    if (score >= 40) return "text-yellow-700";
    return "text-red-700";
  };

  if (isMobile) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
      >
        <Card className="border-none shadow-2xl bg-gradient-to-br from-white via-skin-light/20 to-green-50/30 backdrop-blur-xl overflow-hidden">
          <CardHeader className="bg-gradient-to-r from-skin-primary/20 via-skin-primary/15 to-green-500/15 py-5 px-5 border-b border-skin-primary/20">
            <CardTitle className="text-lg text-skin-primary font-bold flex items-center gap-3">
              <motion.div 
                className="p-3 bg-gradient-to-br from-skin-primary/25 to-green-500/20 rounded-2xl shadow-lg"
                whileHover={{ scale: 1.05, rotate: 5 }}
                transition={{ type: "spring", stiffness: 400, damping: 10 }}
              >
                <Activity className="h-5 w-5" />
              </motion.div>
              <div>
                <span className="text-lg font-bold bg-gradient-to-r from-skin-primary to-green-600 bg-clip-text text-transparent">
                  Advanced Skin Analysis
                </span>
                <p className="text-xs text-gray-600 font-normal mt-1">
                  Detailed skin characteristics assessment
                </p>
              </div>
            </CardTitle>
          </CardHeader>
          
          <CardContent className="p-5">
            <div className="space-y-4">
              {conditionSections.map((section, index) => {
                const Icon = section.icon;
                const avgScore = section.data.reduce((sum, item) => sum + item.score, 0) / section.data.length;
                
                return (
                  <motion.div
                    key={section.title}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.1 * index, duration: 0.5 }}
                    className="group relative"
                  >
                    <div className={`bg-gradient-to-br ${section.bgGradient} rounded-2xl border-2 ${section.borderColor} p-4 hover:shadow-xl transition-all duration-300 relative overflow-hidden hover:scale-[1.01]`}>
                      {/* Background Pattern */}
                      <div className="absolute inset-0 opacity-10">
                        <div className="absolute inset-0 bg-gradient-to-br from-transparent via-white/50 to-transparent"></div>
                      </div>

                      {/* Header */}
                      <div className="flex items-center gap-3 mb-4 relative z-10">
                        <motion.div 
                          className={`p-2.5 bg-gradient-to-r ${section.gradient} rounded-xl shadow-lg`}
                          whileHover={{ scale: 1.1, rotate: 10 }}
                          transition={{ type: "spring", stiffness: 400, damping: 10 }}
                        >
                          <Icon className="h-4 w-4 text-white" />
                        </motion.div>
                        <div className="flex-1">
                          <h3 className={`font-bold ${section.accentColor} text-sm`}>{section.title}</h3>
                          <div className="flex items-center gap-2 mt-1">
                            <TrendingUp className="h-3 w-3 text-gray-500" />
                            <span className={`text-xs font-semibold ${getScoreTextColor(avgScore)}`}>
                              {Math.round(avgScore)}% Score
                            </span>
                          </div>
                        </div>
                        <Badge variant="outline" className={`${section.accentColor} border-current text-[10px] px-2 py-0.5`}>
                          {section.data.length} metrics
                        </Badge>
                      </div>
                      
                      {/* Overall Score Visualization */}
                      <div className="mb-4 relative z-10">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-semibold text-gray-700">Overall Assessment</span>
                          <span className={`text-xs font-bold ${getScoreTextColor(avgScore)}`}>
                            {Math.round(avgScore)}%
                          </span>
                        </div>
                        <div className="h-2 bg-white/70 rounded-full overflow-hidden shadow-inner">
                          <motion.div 
                            className={`h-full ${getScoreColor(avgScore)} rounded-full shadow-sm`}
                            initial={{ width: 0 }}
                            animate={{ width: `${avgScore}%` }}
                            transition={{ delay: 0.3 + (0.1 * index), duration: 1 }}
                          />
                        </div>
                      </div>
                      
                      {/* Enhanced Metrics */}
                      <div className="space-y-3 relative z-10">
                        {section.data.map((item, itemIndex) => (
                          <motion.div 
                            key={itemIndex}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 + (itemIndex * 0.05) }}
                            className="bg-white/80 backdrop-blur-sm rounded-xl p-3 border border-white/50 hover:bg-white/90 transition-all duration-200"
                          >
                            <div className="flex justify-between items-center mb-2">
                              <span className="text-xs text-gray-700 font-semibold">{item.label}</span>
                              <div className="flex items-center gap-2">
                                <span className={`text-xs font-bold ${getScoreTextColor(item.score)}`}>
                                  {item.score}%
                                </span>
                                <div className="w-8 h-1.5 bg-gray-200 rounded-full overflow-hidden">
                                  <motion.div 
                                    className={`h-full ${getScoreColor(item.score)} rounded-full`}
                                    initial={{ width: 0 }}
                                    animate={{ width: `${item.score}%` }}
                                    transition={{ delay: 0.5 + (itemIndex * 0.1), duration: 0.8 }}
                                  />
                                </div>
                              </div>
                            </div>
                            
                            <div className="flex items-center justify-between">
                              <span className="text-xs text-gray-800 font-bold bg-white/70 px-2 py-1 rounded-lg border border-white/40">
                                {item.value}
                              </span>
                              <motion.div
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                transition={{ delay: 0.6 + (itemIndex * 0.1), type: "spring", stiffness: 200 }}
                                className={`w-2 h-2 ${getScoreColor(item.score)} rounded-full shadow-sm`}
                              />
                            </div>
                          </motion.div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Enhanced Summary Insights */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
              className="mt-6 p-5 bg-gradient-to-r from-skin-primary/10 via-green-500/10 to-skin-primary/10 rounded-2xl border-2 border-skin-primary/20 backdrop-blur-sm"
            >
              <div className="flex items-center gap-3 mb-4">
                <motion.div 
                  className="p-2.5 bg-gradient-to-r from-skin-primary to-green-500 rounded-xl shadow-lg"
                  whileHover={{ scale: 1.1, rotate: 10 }}
                  transition={{ type: "spring", stiffness: 400, damping: 10 }}
                >
                  <Sparkles className="h-4 w-4 text-white" />
                </motion.div>
                <h4 className="text-base font-bold text-skin-primary">Key Insights</h4>
              </div>
              <div className="space-y-3 text-sm">
                <div className="bg-white/70 backdrop-blur-sm rounded-xl p-3 border border-white/40">
                  <h5 className="font-semibold text-gray-800 mb-2 text-xs">Strongest Areas</h5>
                  <p className="text-gray-700 leading-relaxed text-xs">
                    Your skin shows excellent barrier function and good hydration levels, 
                    indicating a healthy foundation for skincare routines.
                  </p>
                </div>
                <div className="bg-white/70 backdrop-blur-sm rounded-xl p-3 border border-white/40">
                  <h5 className="font-semibold text-gray-800 mb-2 text-xs">Areas for Improvement</h5>
                  <p className="text-gray-700 leading-relaxed text-xs">
                    Focus on evening skin tone and texture refinement through targeted 
                    treatments and consistent skincare practices.
                  </p>
                </div>
              </div>
            </motion.div>
          </CardContent>
        </Card>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
    >
      <Card className="border-2 border-skin-primary/20 shadow-xl bg-gradient-to-br from-white via-skin-light/10 to-skin-light/20 overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-skin-primary/15 via-skin-primary/10 to-skin-primary/5 py-6 px-8 border-b border-skin-primary/20">
          <CardTitle className="text-xl text-skin-primary font-bold flex items-center gap-3">
            <motion.div 
              className="p-3 bg-gradient-to-br from-skin-primary/20 to-skin-primary/10 rounded-xl shadow-lg"
              whileHover={{ scale: 1.05, rotate: 5 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              <Eye className="h-6 w-6" />
            </motion.div>
            <div>
              <span>Advanced Skin Condition Analysis</span>
              <p className="text-sm text-gray-600 font-normal mt-1">
                Comprehensive assessment of your skin's key characteristics
              </p>
            </div>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="p-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {conditionSections.map((section, index) => {
              const Icon = section.icon;
              const avgScore = section.data.reduce((sum, item) => sum + item.score, 0) / section.data.length;
              
              return (
                <motion.div
                  key={section.title}
                  initial={{ opacity: 0, x: index % 2 === 0 ? -30 : 30 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 * index, duration: 0.6 }}
                  className="group relative"
                >
                  <div className={`bg-gradient-to-br ${section.bgGradient} rounded-2xl border-2 ${section.borderColor} p-6 hover:shadow-xl transition-all duration-500 hover:scale-[1.02] relative overflow-hidden`}>
                    {/* Background Pattern */}
                    <div className="absolute inset-0 opacity-5">
                      <div className="absolute inset-0 bg-gradient-to-br from-transparent via-white to-transparent"></div>
                    </div>
                    
                    {/* Header */}
                    <div className="flex items-center gap-4 mb-6 relative z-10">
                      <motion.div 
                        className={`p-3 bg-gradient-to-r ${section.gradient} rounded-xl shadow-lg`}
                        whileHover={{ scale: 1.1, rotate: 10 }}
                        transition={{ type: "spring", stiffness: 400, damping: 10 }}
                      >
                        <Icon className="h-6 w-6 text-white" />
                      </motion.div>
                      <div className="flex-1">
                        <h3 className="font-bold text-gray-800 text-lg">{section.title}</h3>
                        <div className="flex items-center gap-2 mt-1">
                          <TrendingUp className="h-4 w-4 text-gray-500" />
                          <span className={`text-sm font-semibold ${getScoreTextColor(avgScore)}`}>
                            Overall Score: {Math.round(avgScore)}%
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    {/* Overall Score Bar */}
                    <div className="mb-6 relative z-10">
                      <div className="h-3 bg-white/50 rounded-full overflow-hidden shadow-inner">
                        <motion.div 
                          className={`h-full ${getScoreColor(avgScore)} rounded-full shadow-sm`}
                          initial={{ width: 0 }}
                          animate={{ width: `${avgScore}%` }}
                          transition={{ delay: 0.3 + (0.1 * index), duration: 1 }}
                        />
                      </div>
                    </div>
                    
                    {/* Data Points */}
                    <div className="space-y-4 relative z-10">
                      {section.data.map((item, itemIndex) => (
                        <motion.div 
                          key={itemIndex}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.4 + (0.1 * itemIndex) }}
                          className="bg-white/60 backdrop-blur-sm rounded-xl p-4 border border-white/30 hover:bg-white/80 transition-all duration-300"
                        >
                          <div className="flex justify-between items-start mb-3">
                            <span className="text-sm text-gray-700 font-semibold">{item.label}</span>
                            <span className={`text-xs font-bold px-2 py-1 rounded-full bg-white/70 ${getScoreTextColor(item.score)}`}>
                              {item.score}%
                            </span>
                          </div>
                          
                          <div className="mb-2">
                            <span className="text-sm text-gray-800 font-bold bg-white/70 px-3 py-1.5 rounded-lg border border-white/50">
                              {item.value}
                            </span>
                          </div>
                          
                          <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                            <motion.div 
                              className={`h-full ${getScoreColor(item.score)} rounded-full`}
                              initial={{ width: 0 }}
                              animate={{ width: `${item.score}%` }}
                              transition={{ delay: 0.5 + (0.1 * itemIndex), duration: 0.8 }}
                            />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
          
          {/* Summary Insights */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="mt-8 p-6 bg-gradient-to-r from-skin-primary/5 via-skin-primary/10 to-skin-primary/5 rounded-2xl border-2 border-skin-primary/20"
          >
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2.5 bg-skin-primary/10 rounded-xl">
                <Sparkles className="h-5 w-5 text-skin-primary" />
              </div>
              <h4 className="text-lg font-bold text-skin-primary">Key Insights</h4>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="bg-white/60 backdrop-blur-sm rounded-xl p-4 border border-white/30">
                <h5 className="font-semibold text-gray-800 mb-2">Strongest Areas</h5>
                <p className="text-gray-700 leading-relaxed">
                  Your skin shows excellent barrier function and good hydration levels, 
                  indicating a healthy foundation for skincare routines.
                </p>
              </div>
              <div className="bg-white/60 backdrop-blur-sm rounded-xl p-4 border border-white/30">
                <h5 className="font-semibold text-gray-800 mb-2">Areas for Improvement</h5>
                <p className="text-gray-700 leading-relaxed">
                  Focus on evening skin tone and texture refinement through targeted 
                  treatments and consistent skincare practices.
                </p>
              </div>
            </div>
          </motion.div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
