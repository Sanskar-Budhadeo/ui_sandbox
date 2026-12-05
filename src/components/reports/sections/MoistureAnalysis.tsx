
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Droplet, Droplets, Waves, ShieldCheck, Activity, Zap } from "lucide-react";
import { SkinAnalysis } from "@/components/reports/types";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";

interface MoistureAnalysisProps {
  analysis: SkinAnalysis;
}

export const MoistureAnalysis: React.FC<MoistureAnalysisProps> = ({ analysis }) => {
  const hydrationLevel = analysis?.hydration_level || 0;
  
  // Convert sebum production to numeric value for visualization
  const oilLevel = analysis?.sebum_production ? 
    (analysis.sebum_production === 'Very Oily' ? 85 : 
     analysis.sebum_production === 'Oily' ? 70 :
     analysis.sebum_production === 'Normal' ? 50 :
     analysis.sebum_production === 'Dry' ? 30 : 20) : 50;
     
  // Convert barrier strength to numeric value
  const barrierLevel = analysis?.barrier_strength ? 
    (analysis.barrier_strength === 'Very Strong' ? 90 :
     analysis.barrier_strength === 'Strong' ? 75 :
     analysis.barrier_strength === 'Moderate' ? 60 :
     analysis.barrier_strength === 'Weak' ? 40 : 25) : 60;

  // Get hydration status and styling
  const getHydrationStatus = (level: number) => {
    if (level >= 80) return { 
      status: "Excellent", 
      color: "text-emerald-600", 
      bg: "bg-gradient-to-r from-emerald-50 to-green-50", 
      border: "border-emerald-300",
      gradient: "from-emerald-500 to-green-500"
    };
    if (level >= 65) return { 
      status: "Good", 
      color: "text-blue-600", 
      bg: "bg-gradient-to-r from-blue-50 to-cyan-50", 
      border: "border-blue-300",
      gradient: "from-blue-500 to-cyan-500"
    };
    if (level >= 50) return { 
      status: "Moderate", 
      color: "text-yellow-600", 
      bg: "bg-gradient-to-r from-yellow-50 to-amber-50", 
      border: "border-yellow-300",
      gradient: "from-yellow-500 to-amber-500"
    };
    if (level >= 35) return { 
      status: "Low", 
      color: "text-orange-600", 
      bg: "bg-gradient-to-r from-orange-50 to-red-50", 
      border: "border-orange-300",
      gradient: "from-orange-500 to-red-500"
    };
    return { 
      status: "Very Low", 
      color: "text-red-600", 
      bg: "bg-gradient-to-r from-red-50 to-pink-50", 
      border: "border-red-300",
      gradient: "from-red-500 to-pink-500"
    };
  };

  const hydrationStatus = getHydrationStatus(hydrationLevel);

  // Get moisture zones data with fallbacks
  const moistureZones = analysis?.moisture_levels ? [
    { zone: "Forehead", level: analysis.moisture_levels.forehead || "Normal", icon: Waves, color: "from-purple-500 to-indigo-500" },
    { zone: "Cheeks", level: analysis.moisture_levels.cheeks || "Normal", icon: Droplets, color: "from-pink-500 to-rose-500" },
    { zone: "Chin", level: analysis.moisture_levels.chin || "Normal", icon: Droplet, color: "from-blue-500 to-cyan-500" },
  ] : [];

  const getMetricColor = (value: number) => {
    if (value >= 75) return "from-green-500 to-emerald-500";
    if (value >= 50) return "from-blue-500 to-cyan-500";
    if (value >= 30) return "from-yellow-500 to-amber-500";
    return "from-red-500 to-pink-500";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="w-full max-w-full overflow-hidden"
    >
      <Card className="border-2 border-blue-200 shadow-lg bg-gradient-to-br from-white via-blue-50/30 to-cyan-50/20">
        <CardHeader className="bg-gradient-to-r from-blue-100/90 via-cyan-100/70 to-blue-100/90 py-4 px-6 border-b border-blue-200">
          <CardTitle className="text-lg text-blue-700 font-bold flex items-center gap-3">
            <motion.div 
              className="p-2 bg-gradient-to-br from-blue-200/70 to-cyan-200/50 rounded-lg shadow-md"
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400, damping: 10 }}
            >
              <Droplets className="h-5 w-5 text-blue-600" />
            </motion.div>
            <div className="min-w-0 flex-1">
              <span className="text-base sm:text-lg">Hydration & Moisture Analysis</span>
              <p className="text-sm text-blue-600 font-normal mt-1 line-clamp-2">
                Comprehensive moisture barrier and hydration assessment
              </p>
            </div>
          </CardTitle>
        </CardHeader>
        
        <CardContent className="p-4 sm:p-6 space-y-6">
          {/* Main Hydration Score - Compact */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            <motion.div 
              className="flex-shrink-0"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring" }}
            >
              <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-gradient-to-br ${hydrationStatus.gradient} flex items-center justify-center shadow-lg relative`}>
                <span className="text-lg sm:text-xl font-bold text-white">{hydrationLevel}%</span>
              </div>
            </motion.div>
            
            <div className="flex-1 min-w-0">
              <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-2">Overall Hydration Level</h3>
              <motion.div 
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-bold ${hydrationStatus.bg} ${hydrationStatus.color} ${hydrationStatus.border} border-2 shadow-sm`}
              >
                <Activity className="h-4 w-4 flex-shrink-0" />
                <span>{hydrationStatus.status}</span>
              </motion.div>
              
              <div className="mt-3 space-y-2">
                <div className="flex justify-between items-center text-sm text-gray-600">
                  <span className="flex items-center gap-1">
                    <Droplet className="h-4 w-4 flex-shrink-0" />
                    <span className="truncate">Progress</span>
                  </span>
                  <span className="font-semibold whitespace-nowrap">{hydrationLevel}% optimal</span>
                </div>
                <Progress value={hydrationLevel} className="h-3 bg-blue-100" />
              </div>
            </div>
          </div>

          {/* Compact Metrics Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Sebum Production */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-4 border border-amber-200 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-gradient-to-r from-amber-500 to-orange-500 rounded-lg shadow-sm">
                  <Waves className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-amber-800 block truncate">Sebum Production</span>
                  <p className="text-xs text-amber-600">Oil level</p>
                </div>
              </div>
              
              <div className="text-lg font-bold text-amber-700 mb-2 truncate">
                {analysis.sebum_production || "Normal"}
              </div>
              
              <div className="h-2 bg-amber-200 rounded-full overflow-hidden">
                <motion.div 
                  className={`h-full bg-gradient-to-r ${getMetricColor(oilLevel)} rounded-full`}
                  initial={{ width: 0 }}
                  animate={{ width: `${oilLevel}%` }}
                  transition={{ delay: 0.5, duration: 1 }}
                />
              </div>
            </motion.div>

            {/* Barrier Strength */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-gradient-to-br from-green-50 to-teal-50 rounded-xl p-4 border border-green-200 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-gradient-to-r from-green-500 to-emerald-500 rounded-lg shadow-sm">
                  <ShieldCheck className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-green-800 block truncate">Barrier Function</span>
                  <p className="text-xs text-green-600">Protection</p>
                </div>
              </div>
              
              <div className="text-lg font-bold text-green-700 mb-2 truncate">
                {analysis.barrier_strength || "Moderate"}
              </div>
              
              <div className="h-2 bg-green-200 rounded-full overflow-hidden">
                <motion.div 
                  className={`h-full bg-gradient-to-r ${getMetricColor(barrierLevel)} rounded-full`}
                  initial={{ width: 0 }}
                  animate={{ width: `${barrierLevel}%` }}
                  transition={{ delay: 0.6, duration: 1 }}
                />
              </div>
            </motion.div>

            {/* Sensitivity */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-gradient-to-br from-purple-50 to-violet-50 rounded-xl p-4 border border-purple-200 hover:shadow-md transition-shadow"
            >
              <div className="flex items-center gap-2 mb-3">
                <div className="p-2 bg-gradient-to-r from-purple-500 to-violet-500 rounded-lg shadow-sm">
                  <Zap className="h-4 w-4 text-white" />
                </div>
                <div className="min-w-0 flex-1">
                  <span className="text-sm font-bold text-purple-800 block truncate">Sensitivity</span>
                  <p className="text-xs text-purple-600">Reaction</p>
                </div>
              </div>
              
              <div className="text-lg font-bold text-purple-700 mb-2 truncate">
                {analysis.sensitivity_level || "Normal"}
              </div>
              
              <div className="h-2 bg-purple-200 rounded-full overflow-hidden">
                <motion.div 
                  className="h-full bg-gradient-to-r from-purple-500 to-violet-500 rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: "60%" }}
                  transition={{ delay: 0.7, duration: 1 }}
                />
              </div>
            </motion.div>
          </div>

          {/* Facial Zone Moisture Levels - Responsive */}
          {moistureZones.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <h4 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 rounded-lg">
                  <Droplets className="h-4 w-4 text-blue-500" />
                </div>
                <span className="truncate">Facial Zone Moisture Map</span>
              </h4>
              
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {moistureZones.map((zone, index) => {
                  const Icon = zone.icon;
                  return (
                    <motion.div
                      key={zone.zone}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: 0.5 + (index * 0.1) }}
                      className="bg-gradient-to-br from-white to-blue-50/50 rounded-lg p-4 border border-blue-100 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <div className={`p-1.5 bg-gradient-to-r ${zone.color} rounded-lg shadow-sm`}>
                          <Icon className="h-3 w-3 text-white" />
                        </div>
                        <span className="text-sm font-bold text-gray-700 truncate">{zone.zone}</span>
                      </div>
                      
                      <div className="text-base font-bold text-blue-600 mb-2">
                        {zone.level}
                      </div>
                      
                      <div className="h-1.5 bg-blue-100 rounded-full overflow-hidden">
                        <motion.div 
                          className={`h-full bg-gradient-to-r ${zone.color} rounded-full`}
                          initial={{ width: 0 }}
                          animate={{ width: "70%" }}
                          transition={{ delay: 0.8 + (index * 0.1), duration: 0.8 }}
                        />
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* Compact Hydration Tips */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
            className="p-4 bg-gradient-to-r from-blue-50 to-cyan-50 rounded-xl border border-blue-200"
          >
            <h5 className="text-base font-bold text-blue-800 mb-3 flex items-center gap-2">
              <div className="p-1.5 bg-blue-200 rounded-lg">
                <Droplets className="h-4 w-4 text-blue-600" />
              </div>
              <span className="truncate">Personalized Hydration Insights</span>
            </h5>
            
            <p className="text-sm text-blue-700 leading-relaxed mb-3">
              {hydrationLevel >= 70 
                ? "🌟 Excellent hydration! Maintain your routine with hydrating serums for enhanced results."
                : hydrationLevel >= 50
                ? "💧 Moderate hydration. Focus on hyaluronic acid serums and increase water intake."
                : "⚠️ Your skin needs hydration attention. Prioritize ceramides and glycerin products."
              }
            </p>
            
            <div className="flex flex-wrap gap-2">
              <span className="px-2 py-1 bg-blue-200/50 text-blue-800 text-xs font-medium rounded-full">
                💧 Hyaluronic Acid
              </span>
              <span className="px-2 py-1 bg-blue-200/50 text-blue-800 text-xs font-medium rounded-full">
                🛡️ Ceramides
              </span>
              <span className="px-2 py-1 bg-blue-200/50 text-blue-800 text-xs font-medium rounded-full">
                🌿 Glycerin
              </span>
            </div>
          </motion.div>
        </CardContent>
      </Card>
    </motion.div>
  );
};
