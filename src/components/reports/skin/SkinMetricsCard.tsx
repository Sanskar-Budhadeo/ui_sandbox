import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { ScoreMetricCard } from "@/components/ui/ScoreMetricCard";
import { Activity, Droplets, Shield, Sun, Zap } from "lucide-react";
import { ComprehensiveSkinScores, SkinAnalysis } from "@/types/skin-analysis";
import { ComprehensiveSkinScoreCard } from "./ComprehensiveSkinScoreCard";
import { SkinScoreSummary } from "./SkinScoreSummary";

interface SkinMetricsCardProps {
  overallHealthScore: number;
  hydrationLevel: number;
  elasticityScore: number;
  sunDamageAssessment: number;
  comprehensiveScores?: ComprehensiveSkinScores;
  analysis?: SkinAnalysis;
}

export const SkinMetricsCard: React.FC<SkinMetricsCardProps> = ({
  overallHealthScore,
  hydrationLevel,
  elasticityScore,
  sunDamageAssessment,
  comprehensiveScores,
  analysis
}) => {
  const metrics = [
    {
      icon: Shield,
      title: "Overall Health",
      score: overallHealthScore,
      metricType: "health",
      description: "Complete skin health assessment"
    },
    {
      icon: Droplets,
      title: "Hydration Level", 
      score: hydrationLevel,
      metricType: "hydration",
      description: "Moisture content and skin barrier function"
    },
    {
      icon: Zap,
      title: "Elasticity",
      score: elasticityScore,
      metricType: "elasticity",
      description: "Skin firmness and bounce-back ability"
    },
    {
      icon: Sun,
      title: "Sun Damage",
      score: 100 - sunDamageAssessment, // Inverted for display
      metricType: "sun_damage",
      description: "UV damage and photo-aging assessment"
    }
  ];

  return (
    <div className="space-y-6">
      {/* Traditional Basic Metrics */}
      <Card className="border-none shadow-xl bg-gradient-to-br from-white to-skin-light/20">
        <CardContent className="p-6 space-y-6">
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-2 bg-skin-light/30 px-4 py-2 rounded-full mb-3">
              <Activity className="h-5 w-5 text-skin-primary" />
              <span className="font-semibold text-skin-primary">Basic Skin Health Metrics</span>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {metrics.map((metric, index) => {
              const Icon = metric.icon;
              return (
                <motion.div
                  key={metric.title}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1, duration: 0.5 }}
                >
                  <ScoreMetricCard
                    title={metric.title}
                    score={metric.score}
                    category="skin"
                    metricType={metric.metricType}
                    icon={Icon}
                    description={metric.description}
                    showActionMessage={true}
                    variant="detailed"
                  />
                </motion.div>
              );
            })}
          </div>

          <div className="mt-6 p-4 bg-skin-light/30 rounded-lg border-l-4 border-skin-primary">
            <p className="text-sm text-gray-700 font-medium mb-1">Basic Metrics Note</p>
            <p className="text-xs text-gray-600">
              These fundamental metrics provide a quick overview of your skin's overall condition.
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Comprehensive Scoring System */}
      {comprehensiveScores && (
        <>
          <SkinScoreSummary scores={comprehensiveScores} />
          <ComprehensiveSkinScoreCard scores={comprehensiveScores} />
        </>
      )}
    </div>
  );
};