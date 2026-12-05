import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  X, 
  AlertTriangle, 
  AlertCircle, 
  CheckCircle, 
  Info,
  ArrowRight,
  DollarSign,
  Calendar,
  Package,
  Users,
  Activity
} from "lucide-react";
import { DynamicInsight, getSeverityColor, getChangeColor } from "@/hooks/useDynamicInsights";
import { Link } from "react-router-dom";

interface InsightCardProps {
  insight: DynamicInsight;
  onDismiss?: (id: string) => void;
  compact?: boolean;
}

const getTypeIcon = (type: string) => {
  switch (type) {
    case "revenue":
      return <DollarSign className="h-5 w-5" />;
    case "appointments":
      return <Calendar className="h-5 w-5" />;
    case "inventory":
      return <Package className="h-5 w-5" />;
    case "patients":
      return <Users className="h-5 w-5" />;
    case "staff":
      return <Users className="h-5 w-5" />;
    case "anomaly":
      return <Activity className="h-5 w-5" />;
    default:
      return <Info className="h-5 w-5" />;
  }
};

const getSeverityIcon = (severity?: string) => {
  switch (severity) {
    case "error":
      return <AlertTriangle className="h-4 w-4" />;
    case "warning":
      return <AlertCircle className="h-4 w-4" />;
    case "success":
      return <CheckCircle className="h-4 w-4" />;
    default:
      return <Info className="h-4 w-4" />;
  }
};

const getChangeIcon = (direction?: string) => {
  switch (direction) {
    case "up":
      return <TrendingUp className="h-4 w-4" />;
    case "down":
      return <TrendingDown className="h-4 w-4" />;
    default:
      return <Minus className="h-4 w-4" />;
  }
};

export const InsightCard: React.FC<InsightCardProps> = ({
  insight,
  onDismiss,
  compact = false,
}) => {
  const severityColor = getSeverityColor(insight.severity);
  const changeColor = getChangeColor(
    insight.change_direction,
    insight.insight_type === "revenue" || insight.insight_type === "patients"
  );

  if (compact) {
    return (
      <div className={`flex items-center gap-3 p-3 rounded-lg border ${severityColor}`}>
        <div className="shrink-0">
          {getTypeIcon(insight.insight_type)}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-sm truncate">{insight.title}</p>
          <p className="text-xs text-muted-foreground truncate">
            {insight.description}
          </p>
        </div>
        {insight.metric_change !== undefined && insight.metric_change !== null && (
          <div className={`flex items-center gap-1 text-sm font-medium ${changeColor}`}>
            {getChangeIcon(insight.change_direction)}
            <span>{Math.abs(insight.metric_change)}%</span>
          </div>
        )}
        {onDismiss && (
          <Button
            size="sm"
            variant="ghost"
            className="shrink-0 h-6 w-6 p-0"
            onClick={() => onDismiss(insight.id)}
          >
            <X className="h-3 w-3" />
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className={`border ${severityColor}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className={`p-2 rounded-lg ${severityColor}`}>
            {getTypeIcon(insight.insight_type)}
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h4 className="font-medium">{insight.title}</h4>
                <p className="text-sm text-muted-foreground mt-1">
                  {insight.description}
                </p>
              </div>
              {onDismiss && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="shrink-0 h-8 w-8 p-0"
                  onClick={() => onDismiss(insight.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>

            {(insight.metric_value !== undefined || insight.metric_change !== undefined) && (
              <div className="flex items-center gap-4 mt-3">
                {insight.metric_value !== undefined && insight.metric_value !== null && (
                  <div>
                    <p className="text-2xl font-bold">
                      {insight.insight_type === "revenue" && "₹"}
                      {typeof insight.metric_value === "number" 
                        ? insight.metric_value.toLocaleString() 
                        : insight.metric_value}
                    </p>
                  </div>
                )}
                {insight.metric_change !== undefined && insight.metric_change !== null && (
                  <div className={`flex items-center gap-1 ${changeColor}`}>
                    {getChangeIcon(insight.change_direction)}
                    <span className="font-medium">
                      {insight.metric_change > 0 ? "+" : ""}
                      {insight.metric_change}%
                    </span>
                    <span className="text-sm text-muted-foreground">vs last period</span>
                  </div>
                )}
              </div>
            )}

            {insight.action_url && (
              <Link to={insight.action_url}>
                <Button variant="link" className="p-0 h-auto mt-2">
                  View Details
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              </Link>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default InsightCard;
