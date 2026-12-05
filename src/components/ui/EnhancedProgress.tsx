import React from "react";
import { Progress } from "./progress";
import { cn } from "@/lib/utils";
import { getScoringTextColor } from "./scoring-colors";

interface EnhancedProgressProps {
  value: number;
  size?: "sm" | "md" | "lg";
  showRangeMarkers?: boolean;
  showLabels?: boolean;
  className?: string;
}

export const EnhancedProgress: React.FC<EnhancedProgressProps> = ({
  value,
  size = "md",
  showRangeMarkers = true,
  showLabels = true,
  className
}) => {
  const sizeClasses = {
    sm: "h-2",
    md: "h-4", 
    lg: "h-6"
  };

  const markerSizeClasses = {
    sm: "h-4 text-xs",
    md: "h-6 text-xs",
    lg: "h-8 text-sm"
  };

  const getProgressColor = (val: number): string => {
    return getScoringTextColor(val).replace('text-', 'bg-');
  };

  return (
    <div className={cn("relative w-full", className)}>
      <Progress 
        value={value}
        className={sizeClasses[size]}
        indicatorClassName={getProgressColor(value)}
      />
      
      {/* Range Markers */}
      {showRangeMarkers && (
        <div className="absolute -top-1 left-0 right-0 flex justify-between pointer-events-none">
          {[
            { pos: 0, label: "0", color: "bg-scoring-critical" },
            { pos: 30, label: "30", color: "bg-scoring-poor" },
            { pos: 50, label: "50", color: "bg-scoring-average" },
            { pos: 70, label: "70", color: "bg-scoring-good" },
            { pos: 85, label: "85", color: "bg-scoring-excellent" }
          ].map((marker, index) => (
            <div key={index} className="flex flex-col items-center">
              <div 
                className={cn("w-0.5", markerSizeClasses[size].split(' ')[0], marker.color)}
                style={{ marginLeft: index === 0 ? '0' : '-1px' }}
              ></div>
              {showLabels && (
                <span className={cn(
                  "mt-1 font-medium",
                  markerSizeClasses[size].split(' ')[1],
                  getScoringTextColor(marker.pos)
                )}>
                  {marker.label}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};