import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface CompactScoreBarProps {
  title: string;
  score: number;
  icon: React.ReactNode;
  explanation?: string;
}

const getScoreTheme = (score: number, scoreType: string) => {
  if (scoreType === 'complexity' || scoreType === 'risk') {
    // Lower is better for complexity and risk
    if (score <= 30) return { color: 'bg-scoring-excellent', textColor: 'text-scoring-excellent', label: 'Excellent' };
    if (score <= 50) return { color: 'bg-scoring-good', textColor: 'text-scoring-good', label: 'Good' };
    if (score <= 70) return { color: 'bg-scoring-average', textColor: 'text-scoring-average', label: 'Moderate' };
    return { color: 'bg-scoring-poor', textColor: 'text-scoring-poor', label: 'High' };
  } else {
    // Higher is better for safety and authenticity
    if (score >= 85) return { color: 'bg-scoring-excellent', textColor: 'text-scoring-excellent', label: 'Excellent' };
    if (score >= 70) return { color: 'bg-scoring-good', textColor: 'text-scoring-good', label: 'Good' };
    if (score >= 50) return { color: 'bg-scoring-average', textColor: 'text-scoring-average', label: 'Average' };
    return { color: 'bg-scoring-poor', textColor: 'text-scoring-poor', label: 'Poor' };
  }
};

export const CompactScoreBar: React.FC<CompactScoreBarProps> = ({
  title,
  score,
  icon,
  explanation
}) => {
  const scoreType = title.toLowerCase().includes('safety') ? 'safety' :
                   title.toLowerCase().includes('authenticity') ? 'authenticity' :
                   title.toLowerCase().includes('complexity') ? 'complexity' :
                   title.toLowerCase().includes('risk') ? 'risk' : 'default';
  
  const theme = getScoreTheme(score, scoreType);

  return (
    <div className="p-3 bg-white rounded-lg border border-gray-200 hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          {icon}
          <span className="font-medium text-gray-800 text-sm">{title}</span>
        </div>
        <Badge className={cn("text-xs px-2 py-1", theme.color)}>
          {theme.label}
        </Badge>
      </div>
      
      <div className="flex items-center gap-3">
        <div className="flex-1">
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div 
              className={cn("h-2 rounded-full transition-all duration-700", theme.color)}
              style={{ width: `${Math.min(score, 100)}%` }}
            />
          </div>
        </div>
        <span className={cn("text-lg font-bold", theme.textColor)}>
          {score}
        </span>
      </div>
      
      {explanation && (
        <p className="text-xs text-gray-600 mt-2 leading-relaxed">
          {explanation}
        </p>
      )}
    </div>
  );
};