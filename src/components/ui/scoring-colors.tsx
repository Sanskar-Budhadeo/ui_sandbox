
import { cn } from "@/lib/utils";

interface ScoringProps {
  score: number;
  className?: string;
}

const getScoringClasses = (score: number) => {
  if (score >= 85) return {
    text: 'text-scoring-excellent',
    bg: 'bg-scoring-excellent',
    border: 'border-scoring-excellent',
    stroke: 'stroke-scoring-excellent',
    label: 'Excellent'
  };
  if (score >= 70) return {
    text: 'text-scoring-good',
    bg: 'bg-scoring-good',
    border: 'border-scoring-good',
    stroke: 'stroke-scoring-good',
    label: 'Good'
  };
  if (score >= 50) return {
    text: 'text-scoring-average',
    bg: 'bg-scoring-average',
    border: 'border-scoring-average',
    stroke: 'stroke-scoring-average',
    label: 'Average'
  };
  if (score >= 30) return {
    text: 'text-scoring-poor',
    bg: 'bg-scoring-poor',
    border: 'border-scoring-poor',
    stroke: 'stroke-scoring-poor',
    label: 'Poor'
  };
  return {
    text: 'text-scoring-critical',
    bg: 'bg-scoring-critical',
    border: 'border-scoring-critical',
    stroke: 'stroke-scoring-critical',
    label: 'Critical'
  };
};

export const getScoringTextColor = (score: number): string => getScoringClasses(score).text;
export const getScoringBgColor = (score: number): string => getScoringClasses(score).bg;
export const getScoringBorderColor = (score: number): string => getScoringClasses(score).border;
export const getScoringStrokeColor = (score: number): string => getScoringClasses(score).stroke;
export const getScoringLabel = (score: number): string => getScoringClasses(score).label;

// Enhanced scoring functions with opacity variants
export const getScoringBgColorLight = (score: number): string => {
  const baseClass = getScoringBgColor(score);
  return baseClass.replace('bg-scoring-', 'bg-scoring-') + '/20';
};

export const getScoringBorderColorSubtle = (score: number): string => {
  const baseClass = getScoringBorderColor(score);
  return baseClass.replace('border-scoring-', 'border-scoring-') + '/30';
};

// Enhanced scoring functions with range context
export const getScoringIcon = (score: number): string => {
  if (score >= 85) return '✓';
  if (score >= 70) return '✓';
  if (score >= 50) return '⚠';
  if (score >= 30) return '⚠';
  return '❌';
};

export const getScoringRangeMessage = (score: number): string => {
  if (score >= 85) return 'Excellent - Continue current practices';
  if (score >= 70) return 'Good - Minor improvements may help';
  if (score >= 50) return 'Average - Consider optimization';
  if (score >= 30) return 'Poor - Improvement needed';
  return 'Critical - Seek professional guidance';
};

export const ScoringText = ({ score, className, children }: ScoringProps & { children: React.ReactNode }) => {
  const colorClass = getScoringTextColor(score);
  return (
    <span className={cn(colorClass, className)}>
      {children}
    </span>
  );
};

export const ScoringBackground = ({ score, className, children }: ScoringProps & { children: React.ReactNode }) => {
  const colorClass = getScoringBgColor(score);
  return (
    <div className={cn(colorClass, className)}>
      {children}
    </div>
  );
};

export const ScoringBadge = ({ score, className }: ScoringProps) => {
  const { text: textColorClass, label } = getScoringClasses(score);
  const bgColorClass = getScoringBgColor(score);
  const borderColorClass = getScoringBorderColor(score);
  
  return (
    <span className={cn(
      "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
      bgColorClass.replace('bg-', 'bg-opacity-10 dark:bg-opacity-20'),
      textColorClass,
      borderColorClass,
      className
    )}>
      {label}
    </span>
  );
};

export const ScoringIndicator = ({ score, size = "md", className }: ScoringProps & { size?: "sm" | "md" | "lg" }) => {
  const sizeClasses = {
    sm: "w-2 h-2",
    md: "w-3 h-3", 
    lg: "w-4 h-4"
  };

  return (
    <div className={cn(
      "rounded-full",
      getScoringBgColor(score),
      sizeClasses[size],
      className
    )} />
  );
};
