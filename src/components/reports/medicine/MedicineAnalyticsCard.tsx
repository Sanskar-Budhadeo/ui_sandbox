
import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScoreMetricCard } from "@/components/ui/ScoreMetricCard";
import { Activity, Shield, AlertTriangle, Clock, Pill } from "lucide-react";

interface MedicineAnalyticsCardProps {
  safetyScore: number;
  authenticityScore: number;
  usageComplexityScore: number;
  riskFactorRating: number;
}

export const MedicineAnalyticsCard: React.FC<MedicineAnalyticsCardProps> = ({
  safetyScore,
  authenticityScore,
  usageComplexityScore,
  riskFactorRating
}) => {
  const metrics = [
    {
      icon: Shield,
      title: "Drug Safety",
      score: safetyScore,
      metricType: "safety",
      description: "Overall safety assessment for general use"
    },
    {
      icon: Activity,
      title: "Authenticity Check", 
      score: authenticityScore,
      metricType: "authenticity",
      description: "Product authenticity verification"
    },
    {
      icon: Clock,
      title: "Usage Complexity",
      score: 100 - usageComplexityScore, // Inverted for display
      metricType: "complexity",
      description: "Ease of proper usage and administration"
    },
    {
      icon: AlertTriangle,
      title: "Risk Assessment",
      score: 100 - riskFactorRating, // Inverted for display
      metricType: "risk",
      description: "Overall risk evaluation"
    }
  ];

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-medicine-light/20">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-medicine-primary">
          <Pill className="h-5 w-5" />
          Medicine Safety Analysis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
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
                  category="medicine"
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

        <div className="mt-6 p-4 bg-medicine-light/30 rounded-lg border-l-4 border-medicine-primary">
          <p className="text-sm text-gray-700 font-medium mb-1">Medical Disclaimer</p>
          <p className="text-xs text-gray-600">
            This analysis is for informational purposes only and should not replace professional medical advice. 
            Always consult with a healthcare provider before starting, stopping, or changing any medication.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
