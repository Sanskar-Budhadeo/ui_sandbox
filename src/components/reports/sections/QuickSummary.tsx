
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BarChart3 } from "lucide-react";

interface QuickSummaryProps {
  overallHealthScore: number;
  hairType: string;
  healthStatus: string;
}

export const QuickSummary = ({
  overallHealthScore,
  hairType,
  healthStatus,
}: QuickSummaryProps) => {
  return (
    <Card className="border-hair-primary/20 shadow-sm overflow-hidden">
      <CardHeader className="bg-hair-light pb-3">
        <CardTitle className="text-base flex items-center gap-2 text-hair-primary">
          <BarChart3 className="h-4 w-4" />
          Quick Summary
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4">
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-sm text-gray-600">Overall Health Score</span>
            <span className="text-xl font-bold text-hair-primary">
              {overallHealthScore}%
            </span>
          </div>
          <Progress value={overallHealthScore} className="h-2 bg-gray-100" 
            indicatorClassName={`${overallHealthScore > 70 ? 'bg-green-500' : overallHealthScore > 40 ? 'bg-amber-500' : 'bg-red-500'}`}
          />
          <div className="grid grid-cols-2 gap-4 mt-4">
            <div className="p-3 bg-gradient-to-r from-hair-light/50 to-white rounded-lg border border-hair-primary/10">
              <div className="text-xs text-gray-500 mb-1">Hair Type</div>
              <div className="font-medium text-hair-primary">{hairType}</div>
            </div>
            <div className="p-3 bg-gradient-to-r from-hair-light/50 to-white rounded-lg border border-hair-primary/10">
              <div className="text-xs text-gray-500 mb-1">Health Status</div>
              <div className="font-medium text-hair-primary">{healthStatus}</div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
