import React from "react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AlertTriangle, AlertCircle, CheckCircle, HelpCircle } from "lucide-react";
import { getRiskColor, getRiskLabel } from "@/hooks/useNoShowPredictions";

interface NoShowRiskBadgeProps {
  riskLevel?: "low" | "medium" | "high" | "critical";
  riskScore?: number;
  showScore?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export const NoShowRiskBadge: React.FC<NoShowRiskBadgeProps> = ({
  riskLevel,
  riskScore,
  showScore = false,
  size = "md",
  className = "",
}) => {
  if (!riskLevel) return null;

  const getIcon = () => {
    const iconSize = size === "sm" ? 12 : size === "lg" ? 18 : 14;
    switch (riskLevel) {
      case "critical":
        return <AlertTriangle className="shrink-0" size={iconSize} />;
      case "high":
        return <AlertCircle className="shrink-0" size={iconSize} />;
      case "medium":
        return <HelpCircle className="shrink-0" size={iconSize} />;
      case "low":
        return <CheckCircle className="shrink-0" size={iconSize} />;
      default:
        return null;
    }
  };

  const sizeClasses = {
    sm: "text-xs px-1.5 py-0.5",
    md: "text-sm px-2 py-1",
    lg: "text-base px-3 py-1.5",
  };

  const colorClasses = getRiskColor(riskLevel);
  const label = getRiskLabel(riskLevel);

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={`${colorClasses} ${sizeClasses[size]} flex items-center gap-1 font-medium ${className}`}
          >
            {getIcon()}
            {showScore && riskScore !== undefined ? (
              <span>{Math.round(riskScore * 100)}%</span>
            ) : (
              <span className="capitalize">{riskLevel}</span>
            )}
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <div className="text-sm">
            <p className="font-medium">{label}</p>
            {riskScore !== undefined && (
              <p className="text-muted-foreground">
                Risk Score: {Math.round(riskScore * 100)}%
              </p>
            )}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

export default NoShowRiskBadge;
