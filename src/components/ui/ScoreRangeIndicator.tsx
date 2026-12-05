import React from "react";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { getScoreTheme, CategoryType } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import { Info, CheckCircle, AlertTriangle, XCircle } from "lucide-react";

interface ScoreRangeIndicatorProps {
  score: number;
  category?: CategoryType;
  metricType?: string;
  label?: string;
  showProgress?: boolean;
  showDescription?: boolean;
  showActionMessage?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "default" | "compact" | "detailed";
  className?: string;
}

export const ScoreRangeIndicator: React.FC<ScoreRangeIndicatorProps> = ({
  score,
  category = 'general',
  metricType = 'general',
  label,
  showProgress = true,
  showDescription = false,
  showActionMessage = false,
  size = "md",
  variant = "default",
  className
}) => {
  const theme = getScoreTheme(score, category, metricType);
  
  const getIconComponent = () => {
    switch (theme.level) {
      case 'excellent':
      case 'good':
        return <CheckCircle className="h-4 w-4 text-current" />;
      case 'average':
        return <AlertTriangle className="h-4 w-4 text-current" />;
      case 'poor':
      case 'critical':
        return <XCircle className="h-4 w-4 text-current" />;
      default:
        return <Info className="h-4 w-4 text-current" />;
    }
  };

  const getSizeClasses = () => {
    switch (size) {
      case 'sm':
        return {
          container: "p-2",
          text: "text-xs",
          score: "text-sm",
          badge: "text-xs px-2 py-0.5",
          progress: "h-1"
        };
      case 'lg':
        return {
          container: "p-6",
          text: "text-base",
          score: "text-2xl",
          badge: "text-sm px-3 py-1",
          progress: "h-3"
        };
      default:
        return {
          container: "p-4",
          text: "text-sm",
          score: "text-lg",
          badge: "text-xs px-2.5 py-0.5",
          progress: "h-2"
        };
    }
  };

  const sizeClasses = getSizeClasses();

  if (variant === "compact") {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div className={cn("flex flex-col gap-1", className)}>
              {label && (
                <p className="text-xs text-gray-600 font-medium leading-tight">{label}</p>
              )}
              <div className={cn("flex items-center gap-2")}>
                <div className={cn("flex items-center gap-1", theme.textColor)}>
                  {getIconComponent()}
                  <span className={cn("font-semibold", sizeClasses.score)}>
                    {score}%
                  </span>
                </div>
                <Badge 
                  className={cn(
                    "border-current",
                    sizeClasses.badge,
                    theme.textColor
                  )}
                  style={{ 
                    backgroundColor: theme.bgColor,
                    borderColor: theme.color 
                  }}
                >
                  {theme.label}
                </Badge>
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent>
            <div className="max-w-xs">
              <p className="font-semibold">{theme.label}</p>
              <p className="text-xs mt-1">{theme.description}</p>
              {showActionMessage && (
                <p className="text-xs mt-2 font-medium">Action: {theme.actionMessage}</p>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  if (variant === "detailed") {
    return (
      <Card className={cn("border-none shadow-md", className)}>
        <CardContent className={sizeClasses.container}>
          <div className="flex items-center justify-between mb-3">
            {label && (
              <h3 className={cn("font-semibold text-foreground", sizeClasses.text)}>
                {label}
              </h3>
            )}
            <div className={cn("flex items-center gap-2", theme.textColor)}>
              {getIconComponent()}
              <span className={cn("font-bold", sizeClasses.score)}>
                {score}%
              </span>
            </div>
          </div>

          {showProgress && (
            <div className="mb-3">
              <div className="flex justify-between items-center mb-1">
                <Badge 
                  className={cn(
                    "border-current",
                    sizeClasses.badge,
                    theme.textColor
                  )}
                  style={{ 
                    backgroundColor: theme.bgColor,
                    borderColor: theme.color 
                  }}
                >
                  {theme.label}
                </Badge>
                <span className={cn("text-xs text-muted-foreground")}>
                  Score Range
                </span>
              </div>
              <Progress 
                value={score} 
                className={cn("bg-muted", sizeClasses.progress)}
                indicatorClassName={theme.textColor.replace('text-', 'bg-')}
              />
            </div>
          )}

          {showDescription && (
            <p className={cn("text-muted-foreground mb-2", sizeClasses.text)}>
              {theme.description}
            </p>
          )}

          {showActionMessage && (
            <div className={cn(
              "p-2 rounded-md border-l-2",
              sizeClasses.text
            )} style={{ 
              backgroundColor: theme.bgColor,
              borderLeftColor: theme.color 
            }}>
              <p className="font-medium text-foreground">
                Recommended Action:
              </p>
              <p className="text-muted-foreground">
                {theme.actionMessage}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  // Default variant
  return (
    <motion.div 
      className={cn("flex items-center gap-3", className)}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.2 }}
    >
      <div className={cn("flex items-center gap-2", theme.textColor)}>
        {getIconComponent()}
        <span className={cn("font-semibold", sizeClasses.score)}>
          {score}%
        </span>
      </div>
      
      <Badge 
        className={cn(
          "border-current",
          sizeClasses.badge,
          theme.textColor
        )}
        style={{ 
          backgroundColor: theme.bgColor,
          borderColor: theme.color 
        }}
      >
        {theme.label}
      </Badge>
      
      {showProgress && (
        <div className="flex-1 min-w-[60px]">
          <Progress 
            value={score} 
            className={cn("bg-muted", sizeClasses.progress)}
            indicatorClassName={theme.textColor.replace('text-', 'bg-')}
          />
        </div>
      )}
      
      {showDescription && (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="h-4 w-4 text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent>
              <div className="max-w-xs">
                <p className="text-sm">{theme.description}</p>
                {showActionMessage && (
                  <p className="text-xs mt-2 font-medium">
                    Action: {theme.actionMessage}
                  </p>
                )}
              </div>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      )}
    </motion.div>
  );
};

export default ScoreRangeIndicator;