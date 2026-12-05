
import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { RadarAnalysisChart } from "../charts/RadarAnalysisChart";
import { Activity, Pill } from "lucide-react";

interface MedicineRadarChartProps {
  safetyScore: number;
  authenticityScore: number;
  usageComplexityScore: number;
  riskFactorRating: number;
}

export const MedicineRadarChart: React.FC<MedicineRadarChartProps> = ({
  safetyScore,
  authenticityScore,
  usageComplexityScore,
  riskFactorRating
}) => {
  const chartData = [
    { metric: "Drug\nSafety", value: safetyScore, fullMark: 100 },
    { metric: "Product\nAuthenticity", value: authenticityScore, fullMark: 100 },
    { metric: "Usage\nSimplicity", value: 100 - usageComplexityScore, fullMark: 100 },
    { metric: "Safety\nProfile", value: 100 - riskFactorRating, fullMark: 100 },
  ];

  return (
    <Card className="border-none shadow-xl bg-gradient-to-br from-white to-neutral-100/30 dark:from-neutral-800/30 dark:to-neutral-900/50">
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-neutral-700 dark:text-neutral-300">
          <Activity className="h-5 w-5" />
          Medicine Analysis Overview
        </CardTitle>
      </CardHeader>
      <CardContent className="p-6">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 bg-neutral-100 dark:bg-neutral-800 px-4 py-2 rounded-full mb-4">
            <Pill className="h-5 w-5 text-neutral-600 dark:text-neutral-400" />
            <span className="font-semibold text-neutral-700 dark:text-neutral-300">Comprehensive Medicine Assessment</span>
          </div>
        </div>
        <RadarAnalysisChart chartData={chartData} />
        <div className="mt-4 text-center">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            This radar chart shows key safety and quality metrics for this medicine
          </p>
        </div>
      </CardContent>
    </Card>
  );
};
