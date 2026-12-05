import React from "react";
import { motion } from "framer-motion";
import { Activity, Droplets, Shield, Zap } from "lucide-react";
import { HairAnalysis } from "@/types/hair-analysis";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreRangeIndicator } from "@/components/ui/ScoreRangeIndicator";
import { getScoringTextColor } from "@/components/ui/scoring-colors";

interface HairMetricsCardProps {
  analysis: HairAnalysis;
}

// Helper function to map qualitative values to numeric scores
const getQualitativeScore = (value: string, type: 'damage' | 'porosity' | 'elasticity' | 'scalp'): number => {
  const normalized = value.toLowerCase();
  
  switch (type) {
    case 'damage':
      if (normalized.includes('minimal') || normalized.includes('none')) return 85;
      if (normalized.includes('light') || normalized.includes('mild')) return 70;
      if (normalized.includes('moderate')) return 50;
      if (normalized.includes('severe') || normalized.includes('high')) return 30;
      return 60;
    case 'porosity':
      if (normalized.includes('low')) return 85;
      if (normalized.includes('medium') || normalized.includes('normal')) return 70;
      if (normalized.includes('high')) return 50;
      return 70;
    case 'elasticity':
      if (normalized.includes('good') || normalized.includes('excellent')) return 85;
      if (normalized.includes('fair') || normalized.includes('average')) return 65;
      if (normalized.includes('poor') || normalized.includes('low')) return 35;
      return 70;
    case 'scalp':
      if (normalized.includes('healthy') || normalized.includes('normal')) return 90;
      if (normalized.includes('dry')) return 60;
      if (normalized.includes('oily')) return 55;
      if (normalized.includes('irritated') || normalized.includes('inflamed')) return 30;
      return 70;
  }
};

const MetricItem: React.FC<{icon: React.ElementType, label: string, value: string | number, unit?: string, score: number}> = ({ icon: Icon, label, value, unit, score }) => (
  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 text-center flex flex-col justify-between">
    <div>
      <Icon className="h-6 w-6 text-gray-500 mx-auto mb-2" />
      <p className="text-sm text-gray-500">{label}</p>
      <p className={`text-xl font-bold ${getScoringTextColor(score)}`}>{value}{unit}</p>
    </div>
    <ScoreRangeIndicator
      score={score}
      category="hair"
      metricType="health"
      variant="compact"
      className="mt-3 justify-center"
      showProgress={false}
    />
  </div>
);

export const HairMetricsCard = ({ analysis }: HairMetricsCardProps) => {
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
      className="mb-8"
    >
      <Card className="bg-white shadow-lg border border-gray-200">
        <CardHeader className="pb-4">
          <CardTitle className="text-xl font-bold text-gray-800 text-center">Executive Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricItem icon={Activity} label="Overall Health" value={healthScore} unit="%" score={healthScore} />
            <MetricItem icon={Droplets} label="Hydration" value={hydration} unit="%" score={hydration} />
            <MetricItem icon={Shield} label="Strength" value={strength} unit="%" score={strength} />
            <MetricItem icon={Zap} label="Density" value={density} unit="%" score={density} />
          </div>

          <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
            <h3 className="font-semibold text-gray-700 mb-3 text-center">Hair Profile</h3>
            <div className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Hair Type:</span>
                <span className="font-medium text-gray-800">{analysis.hair_type || 'N/A'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Porosity:</span>
                <span className={`font-medium ${getScoringTextColor(getQualitativeScore(analysis.porosity || '', 'porosity'))}`}>
                  {analysis.porosity || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Elasticity:</span>
                <span className={`font-medium ${getScoringTextColor(getQualitativeScore(analysis.elasticity || '', 'elasticity'))}`}>
                  {analysis.elasticity || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Damage Level:</span>
                <span className={`font-medium ${getScoringTextColor(getQualitativeScore(analysis.damage_level || '', 'damage'))}`}>
                  {analysis.damage_level || 'N/A'}
                </span>
              </div>
              <div className="flex justify-between col-span-2">
                <span className="text-gray-500">Scalp Condition:</span>
                <span className={`font-medium ${getScoringTextColor(getQualitativeScore(analysis.scalp_condition || '', 'scalp'))}`}>
                  {analysis.scalp_condition || 'N/A'}
                </span>
              </div>
            </div>
          </div>
          
          <div className="text-center text-xs text-gray-500 bg-blue-50 p-3 rounded-lg">
            <p className="leading-relaxed">
              These metrics provide a comprehensive overview of your hair health based on AI analysis 
              of follicle density, shaft integrity, hydration levels, and overall hair condition.
            </p>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};