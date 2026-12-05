
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Shield, Activity, Award, CheckCircle } from "lucide-react";
import { motion } from "framer-motion";
import { getScoringTextColor } from "@/components/ui/scoring-colors";

interface MedicineMetricsCardProps {
  safetyScore: number;
  authenticityScore: number;
  usageComplexityScore: number;
  riskFactorRating: number;
}

const getProgressColorClass = (score: number) => {
  if (score >= 85) return '[&>div]:bg-scoring-excellent';
  if (score >= 70) return '[&>div]:bg-scoring-good';
  if (score >= 50) return '[&>div]:bg-scoring-average';
  if (score >= 30) return '[&>div]:bg-scoring-poor';
  return '[&>div]:bg-scoring-critical';
};

export const MedicineMetricsCard: React.FC<MedicineMetricsCardProps> = ({
  safetyScore,
  authenticityScore,
  usageComplexityScore,
  riskFactorRating,
}) => {
  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-neutral-100/30 dark:from-neutral-800/30 dark:to-neutral-900/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300">
          <Shield className="h-5 w-5" />
          Comprehensive Analysis Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Overall Safety Score */}
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <span className="font-semibold text-foreground">Overall Safety Score</span>
            <span className={`text-2xl font-bold ${getScoringTextColor(safetyScore)}`}>
              {safetyScore}/100
            </span>
          </div>
          <Progress value={safetyScore} className={`h-3 ${getProgressColorClass(safetyScore)}`} />
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 gap-3 md:gap-4">{/* Ensure 2 columns on mobile for better touch targets */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-center p-3 md:p-4 bg-gradient-to-br from-neutral-100/50 to-neutral-200/50 dark:from-neutral-800/50 dark:to-neutral-900/50 rounded-lg border border-neutral-200 dark:border-neutral-700 min-h-[80px] flex flex-col justify-center"
          >
            <div className={`text-lg md:text-xl font-bold ${getScoringTextColor(safetyScore)} mb-1`}>
              {safetyScore}%
            </div>
            <div className="text-sm text-muted-foreground font-medium">Safety</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-center p-3 md:p-4 bg-gradient-to-br from-neutral-100/50 to-neutral-200/50 dark:from-neutral-800/50 dark:to-neutral-900/50 rounded-lg border border-neutral-200 dark:border-neutral-700 min-h-[80px] flex flex-col justify-center"
          >
            <div className={`text-lg md:text-xl font-bold ${getScoringTextColor(authenticityScore)} mb-1`}>
              {authenticityScore}%
            </div>
            <div className="text-sm text-muted-foreground font-medium">Authentic</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-center p-3 md:p-4 bg-gradient-to-br from-neutral-100/50 to-neutral-200/50 dark:from-neutral-800/50 dark:to-neutral-900/50 rounded-lg border border-neutral-200 dark:border-neutral-700 min-h-[80px] flex flex-col justify-center"
          >
            <div className={`text-lg md:text-xl font-bold ${getScoringTextColor(100 - usageComplexityScore)} mb-1`}>
              {100 - usageComplexityScore}%
            </div>
            <div className="text-sm text-muted-foreground font-medium">Efficacy</div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="text-center p-3 md:p-4 bg-gradient-to-br from-neutral-100/50 to-neutral-200/50 dark:from-neutral-800/50 dark:to-neutral-900/50 rounded-lg border border-neutral-200 dark:border-neutral-700 min-h-[80px] flex flex-col justify-center"
          >
            <div className={`text-lg md:text-xl font-bold ${getScoringTextColor(100 - riskFactorRating)} mb-1`}>
              {100 - riskFactorRating}%
            </div>
            <div className="text-sm text-muted-foreground font-medium">Quality</div>
          </motion.div>
        </div>

        {/* Key Insights */}
        <div className="space-y-3">
          <h4 className="font-semibold text-foreground">Key Insights</h4>
          <div className="space-y-2">
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 }}
              className="flex items-center gap-3 p-3 bg-neutral-100 dark:bg-neutral-800/50 rounded-lg border border-neutral-200 dark:border-neutral-700"
            >
              <CheckCircle className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
              <span className="text-sm text-neutral-700 dark:text-neutral-300 font-medium">Verified Authentic Medicine</span>
            </motion.div>
            
            {authenticityScore >= 80 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.6 }}
                className="flex items-center gap-3 p-3 bg-neutral-100 dark:bg-neutral-800/50 rounded-lg border border-neutral-200 dark:border-neutral-700"
              >
                <Award className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300 font-medium">High Authenticity Confidence</span>
              </motion.div>
            )}

            {safetyScore >= 90 && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.7 }}
                className="flex items-center gap-3 p-3 bg-neutral-100 dark:bg-neutral-800/50 rounded-lg border border-neutral-200 dark:border-neutral-700"
              >
                <Shield className="h-4 w-4 text-neutral-600 dark:text-neutral-400 flex-shrink-0" />
                <span className="text-sm text-neutral-700 dark:text-neutral-300 font-medium">Excellent Safety Profile</span>
              </motion.div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
