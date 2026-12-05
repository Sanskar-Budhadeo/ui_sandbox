import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface QuickStat {
  icon?: React.ReactNode;
  value: string | number;
  label: string;
  color?: string;
}

interface QuickStatsBarProps {
  stats: QuickStat[];
  className?: string;
}

export const QuickStatsBar: React.FC<QuickStatsBarProps> = ({
  stats,
  className
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex items-center gap-3 px-3 py-2.5 bg-muted/50 border-b border-border overflow-x-auto scrollbar-hide",
        className
      )}
    >
      {stats.map((stat, index) => (
        <React.Fragment key={index}>
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.05 }}
            className="flex items-center gap-1.5 shrink-0"
          >
            {stat.icon && (
              <span className={cn("flex-shrink-0", stat.color || "text-primary")}>
                {stat.icon}
              </span>
            )}
            <span className="font-semibold text-foreground text-sm">
              {stat.value}
            </span>
            <span className="text-muted-foreground text-xs">
              {stat.label}
            </span>
          </motion.div>
          
          {index < stats.length - 1 && (
            <span className="text-muted-foreground/30 shrink-0">•</span>
          )}
        </React.Fragment>
      ))}
    </motion.div>
  );
};

export default QuickStatsBar;
