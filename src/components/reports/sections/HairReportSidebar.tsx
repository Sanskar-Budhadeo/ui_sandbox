
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CurlPatternPieChart } from "@/components/reports/charts/CurlPatternPieChart";
import { GrowthPhaseDistributionChart } from "@/components/reports/charts/GrowthPhaseDistributionChart";
import { ScalpHealthRadarChart } from "@/components/reports/charts/ScalpHealthRadarChart";
import { GrowthCycleChart } from "@/components/reports/charts/GrowthCycleChart";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

interface HairReportSidebarProps {
  curlPatternDistribution: any[];
  anagenPercent?: number;
  catagenPercent?: number;
  telogenPercent?: number;
  scalpHealthMetrics: any[];
  growthCycleData: any[];
  recommendedTreatments?: string[];
}

export const HairReportSidebar = ({
  curlPatternDistribution,
  anagenPercent,
  catagenPercent,
  telogenPercent,
  scalpHealthMetrics,
  growthCycleData,
  recommendedTreatments
}: HairReportSidebarProps) => {
  return (
    <div className="space-y-6 sticky top-6">
      {/* Quick Stats Card */}
      <Card className="border-hair-primary/30 shadow-lg bg-gradient-to-br from-hair-light to-white">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg text-hair-primary flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Key Insights
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3">
            <div className="text-center p-3 bg-white rounded-lg border border-hair-primary/10">
              <div className="text-2xl font-bold text-hair-primary">{anagenPercent || 0}%</div>
              <div className="text-sm text-gray-600">Active Growth</div>
            </div>
            <div className="text-center p-3 bg-white rounded-lg border border-hair-primary/10">
              <div className="text-2xl font-bold text-hair-primary">{curlPatternDistribution.length}</div>
              <div className="text-sm text-gray-600">Pattern Types</div>
            </div>
            <div className="text-center p-3 bg-white rounded-lg border border-hair-primary/10">
              <div className="text-2xl font-bold text-hair-primary">{scalpHealthMetrics.length}</div>
              <div className="text-sm text-gray-600">Health Metrics</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Curl Pattern Distribution */}
      <Card className="border-hair-primary/30 shadow-md hover:shadow-lg transition-shadow">
        <CardHeader className="bg-hair-light border-b border-hair-primary/20">
          <CardTitle className="text-lg text-hair-primary">Curl Pattern</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <CurlPatternPieChart data={curlPatternDistribution} />
        </CardContent>
      </Card>
      
      {/* Growth Phase Distribution */}
      <Card className="border-hair-primary/30 shadow-md hover:shadow-lg transition-shadow">
        <CardHeader className="bg-hair-light border-b border-hair-primary/20">
          <CardTitle className="text-lg text-hair-primary">Growth Phases</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <GrowthPhaseDistributionChart 
            anagen={anagenPercent} 
            catagen={catagenPercent} 
            telogen={telogenPercent} 
          />
        </CardContent>
      </Card>
      
      {/* Scalp Health Radar */}
      <Card className="border-hair-primary/30 shadow-md hover:shadow-lg transition-shadow">
        <CardHeader className="bg-hair-light border-b border-hair-primary/20">
          <CardTitle className="text-lg text-hair-primary">Scalp Health</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          <ScalpHealthRadarChart data={scalpHealthMetrics} />
        </CardContent>
      </Card>
      
      {/* Growth Cycle Chart */}
      <Card className="border-hair-primary/30 shadow-md hover:shadow-lg transition-shadow">
        <CardHeader className="bg-hair-light border-b border-hair-primary/20">
          <CardTitle className="text-lg text-hair-primary">Growth Cycle</CardTitle>
        </CardHeader>
        <CardContent className="h-[250px] pt-4">
          <GrowthCycleChart data={growthCycleData} />
        </CardContent>
      </Card>
      
      {/* Recommended Treatments */}
      <Card className="border-hair-primary/30 shadow-md hover:shadow-lg transition-shadow">
        <CardHeader className="bg-hair-light border-b border-hair-primary/20">
          <CardTitle className="text-lg text-hair-primary">Quick Treatments</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {recommendedTreatments && recommendedTreatments.length > 0 ? (
            <div className="space-y-3">
              {recommendedTreatments.slice(0, 3).map((treatment, index) => (
                <motion.div 
                  key={index} 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 * index }}
                  className="p-3 bg-hair-light rounded-lg border border-hair-primary/10 hover:shadow-sm transition-shadow"
                >
                  <p className="text-sm text-gray-700 leading-relaxed">{treatment}</p>
                </motion.div>
              ))}
              {recommendedTreatments.length > 3 && (
                <div className="text-center pt-2">
                  <span className="text-xs text-gray-500">+{recommendedTreatments.length - 3} more treatments</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-6 text-gray-500">
              <div className="w-12 h-12 mx-auto mb-3 opacity-50">💡</div>
              <p className="text-sm">No specific treatments recommended at this time.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
