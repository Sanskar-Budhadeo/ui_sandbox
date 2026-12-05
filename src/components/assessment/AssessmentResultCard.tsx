import React from 'react';
import { motion } from 'framer-motion';
import { LucideIcon } from 'lucide-react';
import { EnhancedCard, EnhancedCardContent } from '@/components/ui/enhanced-card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface AssessmentResultCardProps {
  icon: LucideIcon;
  label: string;
  value: string;
  category: 'skin' | 'hair';
  description?: string;
  severity?: number; // 0-100 for progress visualization
  index?: number;
}

export const AssessmentResultCard: React.FC<AssessmentResultCardProps> = ({
  icon: Icon,
  label,
  value,
  category,
  description,
  severity,
  index = 0,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
    >
      <EnhancedCard 
        variant="interactive"
        className={cn(
          "group hover:shadow-lg transition-all duration-300",
          "border-l-4",
          `border-l-category-${category}`
        )}
      >
        <EnhancedCardContent className="p-3">
          <div className="flex items-start gap-3">
            <div className={cn(
              "p-2 rounded-lg shrink-0 transition-transform group-hover:scale-110",
              `bg-category-${category}-light`
            )}>
              <Icon className={cn("h-4 w-4", `text-category-${category}`)} />
            </div>
            
            <div className="flex-1 min-w-0 space-y-1">
              <div>
                <p className="text-xs text-muted-foreground uppercase tracking-wider">
                  {label}
                </p>
                <p className="text-sm font-semibold mt-0.5">
                  {value}
                </p>
              </div>
              
              {description && (
                <p className="text-xs text-muted-foreground">
                  {description}
                </p>
              )}
              
              {severity !== undefined && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Severity</span>
                    <span className={cn(
                      "font-medium",
                      severity < 30 ? "text-scoring-excellent" :
                      severity < 50 ? "text-scoring-good" :
                      severity < 70 ? "text-scoring-average" :
                      "text-scoring-poor"
                    )}>
                      {severity}%
                    </span>
                  </div>
                  <Progress 
                    value={severity} 
                    className={cn(
                      "h-1",
                      severity < 30 ? "[&>div]:bg-scoring-excellent" :
                      severity < 50 ? "[&>div]:bg-scoring-good" :
                      severity < 70 ? "[&>div]:bg-scoring-average" :
                      "[&>div]:bg-scoring-poor"
                    )}
                  />
                </div>
              )}
            </div>
          </div>
        </EnhancedCardContent>
      </EnhancedCard>
    </motion.div>
  );
};
