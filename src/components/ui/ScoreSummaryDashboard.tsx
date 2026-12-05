import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScoreRangeIndicator } from "./ScoreRangeIndicator";
import { EnhancedProgress } from "./EnhancedProgress";
import { cn } from "@/lib/utils";
import { getScoringTextColor, getScoringLabel } from "./scoring-colors";
import { 
  AlertTriangle, 
  CheckCircle, 
  Clock,
  TrendingUp,
  Activity
} from "lucide-react";

interface ScoreItem {
  id: string;
  label: string;
  score: number;
  category: string;
  metricType: string;
  priority: "high" | "medium" | "low";
  lastUpdated?: string;
}

interface ScoreSummaryDashboardProps {
  scores: ScoreItem[];
  title?: string;
  showPriorityIndicators?: boolean;
  variant?: "default" | "compact" | "detailed";
  className?: string;
}

export const ScoreSummaryDashboard: React.FC<ScoreSummaryDashboardProps> = ({
  scores,
  title = "Health Score Summary",
  showPriorityIndicators = true,
  variant = "default",
  className
}) => {
  const sortedScores = [...scores].sort((a, b) => {
    // Priority sort: high > medium > low, then by score (lowest first for attention)
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    if (a.priority !== b.priority) {
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    }
    return a.score - b.score;
  });

  const getPriorityIcon = (priority: string, score: number) => {
    if (score < 50) return <AlertTriangle className="h-4 w-4 text-red-500" />;
    if (score < 70) return <Clock className="h-4 w-4 text-amber-500" />;
    return <CheckCircle className="h-4 w-4 text-green-500" />;
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'border-red-200 bg-red-50';
      case 'medium': return 'border-amber-200 bg-amber-50';
      case 'low': return 'border-green-200 bg-green-50';
      default: return 'border-gray-200 bg-gray-50';
    }
  };

  if (variant === "compact") {
    return (
      <Card className={cn("border-none shadow-lg", className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-2 mb-4">
            <Activity className="h-5 w-5 text-primary" />
            <h3 className="font-semibold text-foreground">{title}</h3>
          </div>
          
          <div className="space-y-3">
            {sortedScores.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                className="flex items-center justify-between"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {showPriorityIndicators && getPriorityIcon(item.priority, item.score)}
                  <span className="text-sm font-medium truncate">{item.label}</span>
                </div>
                <ScoreRangeIndicator
                  score={item.score}
                  category={item.category as any}
                  metricType={item.metricType}
                  variant="compact"
                  showProgress={false}
                />
              </motion.div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("border-none shadow-xl", className)}>
      <CardContent className="p-6">
        <div className="text-center mb-6">
          <div className="inline-flex items-center gap-2 bg-primary/10 px-4 py-2 rounded-full mb-3">
            <Activity className="h-5 w-5 text-primary" />
            <span className="font-semibold text-primary">{title}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedScores.map((item, index) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1, duration: 0.5 }}
            >
              <Card className={cn(
                "border shadow-sm hover:shadow-md transition-all duration-200",
                showPriorityIndicators && getPriorityColor(item.priority)
              )}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      {showPriorityIndicators && getPriorityIcon(item.priority, item.score)}
                      <h4 className="font-medium text-sm">{item.label}</h4>
                    </div>
                    <Badge 
                      className={cn(
                        "text-xs",
                        getScoringTextColor(item.score),
                        "border-current"
                      )}
                      variant="outline"
                    >
                      {getScoringLabel(item.score)}
                    </Badge>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={cn("text-2xl font-bold", getScoringTextColor(item.score))}>
                        {item.score}%
                      </span>
                      {item.lastUpdated && (
                        <span className="text-xs text-muted-foreground">
                          Updated {item.lastUpdated}
                        </span>
                      )}
                    </div>

                    <EnhancedProgress
                      value={item.score}
                      size="sm"
                      showRangeMarkers={false}
                      showLabels={false}
                    />

                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>Category: {item.category}</span>
                      <span className={cn(
                        "font-medium",
                        item.priority === 'high' ? 'text-red-600' :
                        item.priority === 'medium' ? 'text-amber-600' : 'text-green-600'
                      )}>
                        {item.priority.charAt(0).toUpperCase() + item.priority.slice(1)} Priority
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Summary Statistics */}
        <div className="mt-6 p-4 bg-muted/50 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">
              Average Score: <span className="font-semibold text-foreground">
                {Math.round(scores.reduce((acc, item) => acc + item.score, 0) / scores.length)}%
              </span>
            </span>
            <span className="text-muted-foreground">
              Needs Attention: <span className="font-semibold text-amber-600">
                {scores.filter(item => item.score < 70).length}
              </span>
            </span>
            <span className="text-muted-foreground">
              Excellent: <span className="font-semibold text-green-600">
                {scores.filter(item => item.score >= 85).length}
              </span>
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};