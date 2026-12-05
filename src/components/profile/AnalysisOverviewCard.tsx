
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ArrowRight } from "lucide-react";
import { useNavigate } from "react-router-dom";

interface AnalysisOverviewCardProps {
  title: string;
  icon: React.ReactNode;
  score: number;
  type: string;
  status?: string;
  route: string;
  lastUpdated?: string;
}

export const AnalysisOverviewCard = ({
  title,
  icon,
  score,
  type,
  status,
  route,
  lastUpdated
}: AnalysisOverviewCardProps) => {
  const navigate = useNavigate();
  
  // Format the date if it exists
  const formattedDate = lastUpdated ? new Date(lastUpdated).toLocaleDateString() : undefined;
  
  const handleViewReport = () => {
    console.log("Navigating to route:", route);
    navigate(route);
  };
  
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          {icon}
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-sm font-medium">Health Score</span>
              <span className="text-sm font-medium">{score}%</span>
            </div>
            <Progress 
              value={score} 
              indicatorClassName={
                score >= 80 ? "bg-green-500" : 
                score >= 60 ? "bg-blue-500" : 
                score >= 40 ? "bg-yellow-500" : "bg-red-500"
              }
            />
          </div>
          
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <span className="text-gray-500">Type:</span> {type}
            </div>
            {status && (
              <div>
                <span className="text-gray-500">Status:</span> {status}
              </div>
            )}
            {formattedDate && (
              <div className="col-span-2 text-xs text-gray-400">
                Last updated: {formattedDate}
              </div>
            )}
          </div>
          
          <Button 
            variant="outline" 
            className="w-full flex items-center justify-between" 
            onClick={handleViewReport}
          >
            View Full Analysis
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
