import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AlertCircle, AlertTriangle, TrendingDown, Sun } from "lucide-react";
import { SkinAnalysis, SkinConcern, SunDamageSign } from "@/types/skin-analysis";
import { motion } from "framer-motion";
import { useMobileDetection } from "@/hooks/useMobileDetection";

interface SkinConcernsSectionProps {
  analysis: SkinAnalysis;
}

export const SkinConcernsSection: React.FC<SkinConcernsSectionProps> = ({ analysis }) => {
  const { isMobile } = useMobileDetection();

  // Ensure skin_concerns exists and is properly parsed
  const skinConcerns: SkinConcern[] = React.useMemo(() => {
    if (!analysis?.skin_concerns) return [];
    
    try {
      // Handle array of objects
      if (Array.isArray(analysis.skin_concerns)) {
        return analysis.skin_concerns.map(item => {
          if (typeof item === 'string') {
            try {
              return JSON.parse(item);
            } catch {
              return { concern: item, severity: 50 };
            }
          }
          return item;
        });
      }
      
      // Handle JSON string
      if (typeof analysis.skin_concerns === 'string') {
        try {
          const parsed = JSON.parse(analysis.skin_concerns);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      
      return [];
    } catch (error) {
      console.error('Error parsing skin concerns:', error);
      return [];
    }
  }, [analysis?.skin_concerns]);

  // Ensure sun_damage_signs exists and is properly parsed
  const sunDamageSigns: SunDamageSign[] = React.useMemo(() => {
    if (!analysis?.sun_damage_signs) return [];
    
    try {
      // Handle array of objects
      if (Array.isArray(analysis.sun_damage_signs)) {
        return analysis.sun_damage_signs.map(item => {
          if (typeof item === 'string') {
            try {
              return JSON.parse(item);
            } catch {
              return { description: item, severity: 50 };
            }
          }
          return item;
        });
      }
      
      // Handle JSON string
      if (typeof analysis.sun_damage_signs === 'string') {
        try {
          const parsed = JSON.parse(analysis.sun_damage_signs);
          return Array.isArray(parsed) ? parsed : [];
        } catch {
          return [];
        }
      }
      
      return [];
    } catch (error) {
      console.error('Error parsing sun damage signs:', error);
      return [];
    }
  }, [analysis?.sun_damage_signs]);

  // Create default skin concerns if none exist
  const displayConcerns = skinConcerns.length > 0 ? skinConcerns : [
    { concern: "Hydration needs improvement", severity: 65 },
    { concern: "Uneven skin tone", severity: 40 },
    { concern: "Occasional sensitivity", severity: 30 }
  ];

  // Sort concerns by severity (highest first)
  const sortedConcerns = [...displayConcerns].sort((a, b) => b.severity - a.severity).slice(0, isMobile ? 3 : 4);
  
  // Sort sun damage signs by severity (highest first)
  const sortedSunDamage = sunDamageSigns.length > 0 
    ? [...sunDamageSigns].sort((a, b) => b.severity - a.severity).slice(0, isMobile ? 2 : 3)
    : [];

  const getSeverityColor = (severity: number) => {
    if (severity >= 70) return "from-red-500 to-red-600";
    if (severity >= 50) return "from-amber-500 to-orange-600";
    if (severity >= 30) return "from-yellow-500 to-yellow-600";
    return "from-green-500 to-green-600";
  };

  const getSeverityBg = (severity: number) => {
    if (severity >= 70) return "bg-red-50 border-red-200";
    if (severity >= 50) return "bg-amber-50 border-amber-200";
    if (severity >= 30) return "bg-yellow-50 border-yellow-200";
    return "bg-green-50 border-green-200";
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="w-full max-w-full min-w-0"
    >
      <Card className="border-2 border-skin-primary/20 shadow-lg bg-gradient-to-br from-white to-skin-light/20 overflow-hidden">
        <CardHeader className={`bg-gradient-to-r from-skin-primary/10 to-skin-primary/5 ${isMobile ? 'py-3 px-4' : 'py-4 px-6'} border-b border-skin-primary/10`}>
          <CardTitle className={`${isMobile ? 'text-base' : 'text-lg'} text-skin-primary font-bold flex items-center gap-2`}>
            <div className={`${isMobile ? 'p-1.5' : 'p-2'} bg-skin-primary/10 rounded-lg`}>
              <AlertCircle className={`${isMobile ? 'h-4 w-4' : 'h-5 w-5'}`} />
            </div>
            <span className={isMobile ? 'text-sm' : ''}>Skin Concerns & Analysis</span>
          </CardTitle>
        </CardHeader>
        <CardContent className={`${isMobile ? 'p-4' : 'p-6'}`}>
          {/* Main Concerns */}
          <div className={`${isMobile ? 'mb-6' : 'mb-8'}`}>
            <h3 className={`${isMobile ? 'text-sm' : 'text-base'} font-semibold text-gray-800 ${isMobile ? 'mb-3' : 'mb-4'} flex items-center gap-2`}>
              <TrendingDown className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'} text-skin-primary`} />
              Primary Concerns
            </h3>
            <div className={`grid grid-cols-1 ${isMobile ? 'gap-3' : 'md:grid-cols-2 gap-4'}`}>
              {sortedConcerns.map((concern, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 * index }}
                  className={`rounded-xl ${isMobile ? 'p-3' : 'p-4'} border-2 ${getSeverityBg(concern.severity)} hover:shadow-md transition-all duration-300`}
                >
                  <div className="flex items-start gap-3">
                    <div className={`${isMobile ? 'p-1.5' : 'p-2'} bg-gradient-to-r ${getSeverityColor(concern.severity)} rounded-lg shadow-sm`}>
                      <AlertCircle className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'} text-white`} />
                    </div>
                    <div className="flex-1">
                      <p className={`${isMobile ? 'text-xs' : 'text-sm'} font-semibold text-gray-800 leading-tight ${isMobile ? 'mb-1' : 'mb-2'}`}>
                        {concern.concern}
                      </p>
                      <div className="flex items-center justify-between">
                        <span className={`${isMobile ? 'text-[10px]' : 'text-xs'} text-gray-600 font-medium`}>Severity</span>
                        <span className={`${isMobile ? 'text-[10px]' : 'text-xs'} font-bold text-gray-800`}>{concern.severity}%</span>
                      </div>
                      <div className={`${isMobile ? 'mt-1 h-1.5' : 'mt-2 h-2'} bg-gray-200 rounded-full overflow-hidden`}>
                        <motion.div 
                          className={`h-full bg-gradient-to-r ${getSeverityColor(concern.severity)} rounded-full`}
                          initial={{ width: 0 }}
                          animate={{ width: `${concern.severity}%` }}
                          transition={{ delay: 0.2 + (0.1 * index), duration: 0.8 }}
                        />
                      </div>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
          
          {/* Sun Damage Section */}
          {sortedSunDamage.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 }}
            >
              <h3 className={`${isMobile ? 'text-sm' : 'text-base'} font-semibold text-gray-800 ${isMobile ? 'mb-3' : 'mb-4'} flex items-center gap-2`}>
                <Sun className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'} text-amber-500`} />
                Sun Damage Assessment
              </h3>
              <div className={`${isMobile ? 'space-y-2' : 'space-y-3'}`}>
                {sortedSunDamage.map((sign, index) => (
                  <motion.div 
                    key={index}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 + (0.1 * index) }}
                    className={`rounded-xl ${isMobile ? 'p-3' : 'p-4'} bg-gradient-to-r from-amber-50 to-orange-50 border-2 border-amber-200 hover:shadow-md transition-all duration-300`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`${isMobile ? 'p-1.5' : 'p-2'} bg-gradient-to-r from-amber-500 to-orange-600 rounded-lg shadow-sm`}>
                        <AlertTriangle className={`${isMobile ? 'h-3 w-3' : 'h-4 w-4'} text-white`} />
                      </div>
                      <div className="flex-1">
                        <p className={`${isMobile ? 'text-xs' : 'text-sm'} font-semibold text-amber-900 leading-tight ${isMobile ? 'mb-1' : 'mb-2'}`}>
                          {sign.description}
                        </p>
                        <div className="flex items-center justify-between">
                          <span className={`${isMobile ? 'text-[10px]' : 'text-xs'} text-amber-700 font-medium`}>Impact Level</span>
                          <span className={`${isMobile ? 'text-[10px]' : 'text-xs'} font-bold text-amber-900`}>{sign.severity}%</span>
                        </div>
                        <div className={`${isMobile ? 'mt-1 h-1.5' : 'mt-2 h-2'} bg-amber-200 rounded-full overflow-hidden`}>
                          <motion.div 
                            className="h-full bg-gradient-to-r from-amber-500 to-orange-600 rounded-full"
                            initial={{ width: 0 }}
                            animate={{ width: `${sign.severity}%` }}
                            transition={{ delay: 0.6 + (0.1 * index), duration: 0.8 }}
                          />
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};
