import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface HealthScoreRingProps {
  score: number;
  maxScore?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  label?: string;
  sublabel?: string;
  showPercentage?: boolean;
  className?: string;
  animate?: boolean;
}

const sizeConfig = {
  xs: { ring: 40, stroke: 4, text: 'text-sm', label: 'text-[8px]' },
  sm: { ring: 60, stroke: 6, text: 'text-lg', label: 'text-[10px]' },
  md: { ring: 80, stroke: 8, text: 'text-2xl', label: 'text-xs' },
  lg: { ring: 100, stroke: 10, text: 'text-3xl', label: 'text-sm' },
  xl: { ring: 140, stroke: 12, text: 'text-4xl', label: 'text-base' }
};

const getScoreColor = (score: number) => {
  if (score >= 85) return { stroke: 'stroke-scoring-excellent', text: 'text-scoring-excellent', bg: 'bg-scoring-excellent/10' };
  if (score >= 70) return { stroke: 'stroke-scoring-good', text: 'text-scoring-good', bg: 'bg-scoring-good/10' };
  if (score >= 50) return { stroke: 'stroke-scoring-average', text: 'text-scoring-average', bg: 'bg-scoring-average/10' };
  if (score >= 30) return { stroke: 'stroke-scoring-poor', text: 'text-scoring-poor', bg: 'bg-scoring-poor/10' };
  return { stroke: 'stroke-scoring-critical', text: 'text-scoring-critical', bg: 'bg-scoring-critical/10' };
};

export const HealthScoreRing: React.FC<HealthScoreRingProps> = ({
  score,
  maxScore = 100,
  size = 'md',
  label,
  sublabel,
  showPercentage = true,
  className,
  animate = true
}) => {
  const config = sizeConfig[size];
  const colors = getScoreColor(score);
  const percentage = (score / maxScore) * 100;
  
  const radius = (config.ring - config.stroke) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  return (
    <div className={cn("flex flex-col items-center", className)}>
      <div className="relative" style={{ width: config.ring, height: config.ring }}>
        <svg
          width={config.ring}
          height={config.ring}
          className="transform -rotate-90"
        >
          {/* Background ring */}
          <circle
            cx={config.ring / 2}
            cy={config.ring / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={config.stroke}
            className="text-muted/30"
          />
          
          {/* Progress ring */}
          <motion.circle
            cx={config.ring / 2}
            cy={config.ring / 2}
            r={radius}
            fill="none"
            strokeWidth={config.stroke}
            strokeLinecap="round"
            className={colors.stroke}
            initial={animate ? { strokeDashoffset: circumference } : undefined}
            animate={{ strokeDashoffset }}
            transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
            style={{
              strokeDasharray: circumference
            }}
          />
        </svg>
        
        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span 
            className={cn("font-bold", config.text, colors.text)}
            initial={animate ? { opacity: 0, scale: 0.5 } : undefined}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.5 }}
          >
            {score}
          </motion.span>
          {showPercentage && (
            <span className={cn("text-muted-foreground", config.label)}>/ {maxScore}</span>
          )}
        </div>
      </div>
      
      {/* Labels */}
      {(label || sublabel) && (
        <div className="text-center mt-2">
          {label && <p className="text-sm font-medium text-foreground">{label}</p>}
          {sublabel && <p className="text-xs text-muted-foreground">{sublabel}</p>}
        </div>
      )}
    </div>
  );
};

// Compact multi-ring dashboard component
interface HealthDashboardProps {
  scores: Array<{
    score: number;
    label: string;
    sublabel?: string;
    icon?: React.ReactNode;
  }>;
  className?: string;
}

export const HealthScoreDashboard: React.FC<HealthDashboardProps> = ({
  scores,
  className
}) => {
  const averageScore = Math.round(scores.reduce((acc, s) => acc + s.score, 0) / scores.length);
  const colors = getScoreColor(averageScore);

  return (
    <motion.div 
      className={cn("bg-card rounded-xl p-3 border border-border shadow-sm", className)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Compact Header with Inline Scores */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-foreground">Health</h3>
          <span className={cn("px-2 py-0.5 rounded-full text-xs font-medium", colors.bg, colors.text)}>
            {averageScore >= 70 ? '✨ Great' : averageScore >= 50 ? '👍 Good' : '⚠️ Attention'}
          </span>
        </div>
        
        {/* Inline Score Pills */}
        <div className="flex items-center gap-1.5">
          {scores.map((item, index) => {
            const scoreColors = getScoreColor(item.score);
            return (
              <div
                key={item.label}
                className="flex flex-col items-center"
              >
                <span className={cn("text-sm font-bold", scoreColors.text)}>
                  {item.score}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  {item.label.slice(0, 4)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
};

export default HealthScoreRing;
