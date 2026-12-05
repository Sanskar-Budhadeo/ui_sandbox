
import React from "react";
import { motion } from "framer-motion";
import { HairAnalysis } from "@/types/hair-analysis";
import { Activity, Droplets, Shield, Zap } from "lucide-react";
import { useMobileDetection } from "@/hooks/useMobileDetection";
import { ScoreRangeIndicator } from "@/components/ui/ScoreRangeIndicator";

interface HairMobileMetricsProps {
  analysis: HairAnalysis;
}

const MetricTile: React.FC<{icon: React.ElementType, label: string, value: string | number, unit?: string, score: number}> = ({ icon: Icon, label, value, unit, score }) => (
    <div className="bg-white p-4 rounded-lg border border-gray-200 text-center flex flex-col justify-between shadow-sm">
        <div>
            <Icon className="h-6 w-6 text-gray-500 mx-auto mb-2" />
            <p className="text-xs text-gray-500">{label}</p>
            <p className="text-lg font-bold text-gray-800">{value}{unit}</p>
        </div>
        <ScoreRangeIndicator
          score={score}
          category="hair"
          metricType="health"
          variant="compact"
          className="mt-2 justify-center"
          showProgress={false}
        />
    </div>
);

export const HairMobileMetrics = ({ analysis }: HairMobileMetricsProps) => {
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
    
  const healthScore = parseNumericValue(analysis.overall_health_score, 0);
  const hydration = parseNumericValue(analysis.hydration_score, 75);
  const strength = parseNumericValue(analysis.shaft_integrity, 82);
  const density = parseNumericValue(analysis.follicle_density, 70);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="mb-6"
    >
      <h2 className="text-xl font-bold text-gray-800 mb-4">Executive Summary</h2>
      
      <div className="grid grid-cols-2 gap-3 mb-4">
        <MetricTile icon={Activity} label="Overall Health" value={healthScore} unit="%" score={healthScore} />
        <MetricTile icon={Droplets} label="Hydration" value={hydration} unit="%" score={hydration} />
        <MetricTile icon={Shield} label="Strength" value={strength} unit="%" score={strength} />
        <MetricTile icon={Zap} label="Density" value={density} unit="%" score={density} />
      </div>

      <div className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
        <h3 className="font-semibold text-gray-700 mb-2 text-center">Hair Profile</h3>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <div className="text-gray-500">Hair Type:</div>
            <div className="font-medium text-gray-800 text-right">{analysis.hair_type || 'N/A'}</div>
            <div className="text-gray-500">Porosity:</div>
            <div className="font-medium text-gray-800 text-right">{analysis.porosity || 'N/A'}</div>
            <div className="text-gray-500">Elasticity:</div>
            <div className="font-medium text-gray-800 text-right">{analysis.elasticity || 'N/A'}</div>
            <div className="text-gray-500">Damage:</div>
            <div className="font-medium text-gray-800 text-right">{analysis.damage_level || 'N/A'}</div>
        </div>
      </div>
    </motion.div>
  );
};
