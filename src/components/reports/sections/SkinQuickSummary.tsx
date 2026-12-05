import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScoreRangeIndicator } from "@/components/ui/ScoreRangeIndicator";
import { Activity, TrendingUp, AlertCircle } from "lucide-react";

interface SkinQuickSummaryProps {
  overallHealthScore: number;
  skinType?: string;
  primaryConcerns?: string[];
  recommendations?: string[];
  riskFactors?: string[];
}

export const SkinQuickSummary: React.FC<SkinQuickSummaryProps> = ({
  overallHealthScore,
  skinType,
  primaryConcerns = [],
  recommendations = [],
  riskFactors = []
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-4"
    >
      {/* Overall Score Card */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-white to-skin-light/10">
        <CardContent className="p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-skin-light/30 rounded-lg">
                <Activity className="h-5 w-5 text-skin-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">Overall Skin Health</h3>
                {skinType && (
                  <p className="text-sm text-muted-foreground">Type: {skinType}</p>
                )}
              </div>
            </div>
          </div>
          
          <div className="mt-4">
            <ScoreRangeIndicator
              score={overallHealthScore}
              category="skin"
              metricType="health"
              variant="detailed"
              showProgress={true}
              showDescription={true}
              showActionMessage={true}
            />
          </div>
        </CardContent>
      </Card>

      {/* Quick Insights Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Primary Concerns */}
        <Card className="border-none shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <h4 className="font-medium text-sm">Key Areas</h4>
            </div>
            <div className="space-y-2">
              {primaryConcerns.length > 0 ? (
                primaryConcerns.slice(0, 3).map((concern, index) => (
                  <Badge key={index} variant="outline" className="text-xs">
                    {concern}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">No major concerns identified</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Risk Factors */}
        <Card className="border-none shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <AlertCircle className="h-4 w-4 text-red-600" />
              <h4 className="font-medium text-sm">Risk Factors</h4>
            </div>
            <div className="space-y-2">
              {riskFactors.length > 0 ? (
                riskFactors.slice(0, 3).map((risk, index) => (
                  <Badge key={index} variant="destructive" className="text-xs">
                    {risk}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">No significant risks detected</p>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Top Recommendations */}
        <Card className="border-none shadow-md">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <TrendingUp className="h-4 w-4 text-green-600" />
              <h4 className="font-medium text-sm">Priority Actions</h4>
            </div>
            <div className="space-y-2">
              {recommendations.length > 0 ? (
                recommendations.slice(0, 3).map((rec, index) => (
                  <Badge key={index} variant="secondary" className="text-xs">
                    {rec}
                  </Badge>
                ))
              ) : (
                <p className="text-xs text-muted-foreground">Continue current routine</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </motion.div>
  );
};