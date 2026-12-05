import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Activity, Droplets, Shield, Sun } from "lucide-react";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { ScoreRangeIndicator } from "@/components/ui/ScoreRangeIndicator";

interface SkinMobileMetricsProps {
  overallHealthScore: number;
  hydrationLevel: number;
  elasticityScore: number;
  sunDamageAssessment: number;
}

const MetricTile: React.FC<{
  icon: React.ElementType, 
  label: string, 
  value: string | number, 
  unit?: string, 
  score: number
}> = ({ icon: Icon, label, value, unit, score }) => (
  <div className="bg-white p-4 rounded-lg border border-gray-200 text-center flex flex-col justify-between shadow-sm">
    <div>
      <Icon className="h-6 w-6 text-gray-500 mx-auto mb-2" />
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-bold text-gray-800">{value}{unit}</p>
    </div>
    <ScoreRangeIndicator
      score={score}
      category="skin"
      metricType="health"
      variant="compact"
      className="mt-2 justify-center"
      showProgress={false}
    />
  </div>
);

export const SkinMobileMetrics = ({ 
  overallHealthScore,
  hydrationLevel,
  elasticityScore,
  sunDamageAssessment
}: SkinMobileMetricsProps) => {
  const { isMobile } = useMobileDetection();
  if (!isMobile) {
    return null;
  }
  
  const parseNumericValue = (value: any, defaultValue: number = 75): number => {
    if (typeof value === 'number') return value;
    if (typeof value === 'string') {
      const parsed = parseInt(value, 10);
      return isNaN(parsed) ? defaultValue : parsed;
    }
    return defaultValue;
  };

  const healthScore = parseNumericValue(overallHealthScore);
  const hydration = parseNumericValue(hydrationLevel);
  const elasticity = parseNumericValue(elasticityScore);
  const sunProtection = 100 - parseNumericValue(sunDamageAssessment);

  const metrics = [
    { icon: Shield, label: "Health Score", value: healthScore, unit: "%", score: healthScore },
    { icon: Droplets, label: "Hydration", value: hydration, unit: "%", score: hydration },
    { icon: Activity, label: "Elasticity", value: elasticity, unit: "%", score: elasticity },
    { icon: Sun, label: "Protection", value: sunProtection, unit: "%", score: sunProtection }
  ];

  return (
    <Card className="border-none shadow-lg bg-gradient-to-br from-white to-skin-light/10">
      <CardContent className="p-3">
        <div className="text-center mb-3">
          <div className="inline-flex items-center gap-2 bg-skin-light/30 px-3 py-1.5 rounded-full">
            <Activity className="h-4 w-4 text-skin-primary" />
            <span className="text-sm font-semibold text-skin-primary">Skin Metrics</span>
          </div>
        </div>
        
        <div className="grid grid-cols-2 gap-2">
          {metrics.map((metric, index) => (
            <motion.div
              key={metric.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1, duration: 0.3 }}
            >
              <MetricTile {...metric} />
            </motion.div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
};