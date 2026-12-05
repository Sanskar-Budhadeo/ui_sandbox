
import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, AlertTriangle, CheckCircle, Clock } from "lucide-react";

interface SafetyMatrixProps {
  safetyScore: number;
  authenticityScore: number;
  usageComplexity: number;
  riskFactor: number;
}

export const SafetyMatrix: React.FC<SafetyMatrixProps> = ({
  safetyScore,
  authenticityScore,
  usageComplexity,
  riskFactor
}) => {
  const getSafetyLevel = (score: number) => {
    if (score >= 80) return { level: "High", color: "text-green-600", bg: "bg-green-100" };
    if (score >= 60) return { level: "Moderate", color: "text-yellow-600", bg: "bg-yellow-100" };
    return { level: "Low", color: "text-red-600", bg: "bg-red-100" };
  };

  const getRiskLevel = (risk: number) => {
    if (risk <= 20) return { level: "Low", color: "text-green-600", bg: "bg-green-100" };
    if (risk <= 40) return { level: "Moderate", color: "text-yellow-600", bg: "bg-yellow-100" };
    return { level: "High", color: "text-red-600", bg: "bg-red-100" };
  };

  const safetyLevel = getSafetyLevel(safetyScore);
  const authenticityLevel = getSafetyLevel(authenticityScore);
  const complexityLevel = getSafetyLevel(100 - usageComplexity);
  const riskLevel = getRiskLevel(riskFactor);

  const matrixItems = [
    {
      icon: Shield,
      label: "Safety Level",
      value: safetyLevel.level,
      score: safetyScore,
      color: safetyLevel.color,
      bg: safetyLevel.bg
    },
    {
      icon: CheckCircle,
      label: "Authenticity",
      value: authenticityLevel.level,
      score: authenticityScore,
      color: authenticityLevel.color,
      bg: authenticityLevel.bg
    },
    {
      icon: Clock,
      label: "Usage Ease",
      value: complexityLevel.level,
      score: 100 - usageComplexity,
      color: complexityLevel.color,
      bg: complexityLevel.bg
    },
    {
      icon: AlertTriangle,
      label: "Risk Level",
      value: riskLevel.level,
      score: 100 - riskFactor,
      color: riskLevel.color,
      bg: riskLevel.bg
    }
  ];

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-medicine-light/20">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-medicine-primary">
          <Shield className="h-5 w-5" />
          Safety Assessment Matrix
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {matrixItems.map((item, index) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.1, duration: 0.5 }}
              className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:shadow-md transition-all duration-300"
            >
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${item.bg}`}>
                  <Icon className={`h-4 w-4 ${item.color}`} />
                </div>
                <div>
                  <h4 className="font-medium text-gray-800">{item.label}</h4>
                  <p className="text-sm text-gray-600">{item.score}% score</p>
                </div>
              </div>
              
              <div className={`px-3 py-1 rounded-full text-sm font-medium ${item.bg} ${item.color}`}>
                {item.value}
              </div>
            </motion.div>
          );
        })}
        
        <div className="mt-6 p-4 bg-medicine-light/30 rounded-lg">
          <p className="text-sm text-gray-700 text-center">
            This assessment is based on AI analysis of the product information and should not replace professional medical advice.
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
