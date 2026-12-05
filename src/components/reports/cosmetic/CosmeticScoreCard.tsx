import React from "react";
import { Info } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface CosmeticScoreCardProps {
  title: string;
  score: number;
  icon: React.ReactNode;
  explanation?: string;
  type?: 'safety' | 'comedogenic' | 'environmental' | 'shelf_life';
}

const getScoreTheme = (score: number, type: string) => {
  if (type === 'comedogenic') {
    // Lower is better for comedogenic rating (0-5 scale)
    if (score <= 1) return { color: 'bg-scoring-excellent', textColor: 'text-scoring-excellent', label: 'Non-comedogenic' };
    if (score <= 2) return { color: 'bg-scoring-good', textColor: 'text-scoring-good', label: 'Low Risk' };
    if (score <= 3) return { color: 'bg-scoring-average', textColor: 'text-scoring-average', label: 'Moderate Risk' };
    return { color: 'bg-scoring-poor', textColor: 'text-scoring-poor', label: 'High Risk' };
  } else {
    // Higher is better for safety, environmental, shelf life
    if (score >= 85) return { color: 'bg-scoring-excellent', textColor: 'text-scoring-excellent', label: 'Excellent' };
    if (score >= 70) return { color: 'bg-scoring-good', textColor: 'text-scoring-good', label: 'Good' };
    if (score >= 50) return { color: 'bg-scoring-average', textColor: 'text-scoring-average', label: 'Average' };
    return { color: 'bg-scoring-poor', textColor: 'text-scoring-poor', label: 'Poor' };
  }
};

const getMaxValue = (type: string) => {
  return type === 'comedogenic' ? 5 : 100;
};

export const CosmeticScoreCard: React.FC<CosmeticScoreCardProps> = ({
  title,
  score,
  icon,
  explanation,
  type = 'safety'
}) => {
  const theme = getScoreTheme(score, type);
  const maxValue = getMaxValue(type);
  const progressPercentage = (score / maxValue) * 100;

  return (
    <TooltipProvider>
      <div className="p-2 sm:p-3 bg-white rounded-lg border border-gray-200 hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-1.5 sm:mb-2">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
            <div className="flex-shrink-0">
              {icon}
            </div>
            <span className="font-medium text-gray-800 text-xs sm:text-sm truncate">{title}</span>
            {explanation && (
              <Tooltip>
                <TooltipTrigger asChild>
                  <button className="print:hidden flex-shrink-0">
                    <Info className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground transition-colors" />
                  </button>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">{explanation}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
          <Badge className={cn("text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 flex-shrink-0", theme.color)}>
            {theme.label}
          </Badge>
        </div>
      
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="flex-1">
          <div className="w-full bg-gray-200 rounded-full h-1.5 sm:h-2">
            <div 
              className={cn("h-1.5 sm:h-2 rounded-full transition-all duration-700", theme.color)}
              style={{ width: `${Math.min(progressPercentage, 100)}%` }}
            />
          </div>
        </div>
        <span className={cn("text-sm sm:text-base font-bold flex-shrink-0", theme.textColor)}>
          {type === 'comedogenic' ? `${score}/5` : score}
        </span>
      </div>
      </div>
    </TooltipProvider>
  );
};