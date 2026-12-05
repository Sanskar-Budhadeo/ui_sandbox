import React from 'react';
import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Step {
  label: string;
  status: 'complete' | 'current' | 'upcoming';
}

interface AssessmentProgressIndicatorProps {
  steps: Step[];
  category: 'skin' | 'hair';
}

export const AssessmentProgressIndicator: React.FC<AssessmentProgressIndicatorProps> = ({
  steps,
  category,
}) => {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => (
          <React.Fragment key={index}>
            <div className="flex flex-col items-center gap-2 flex-1">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: index * 0.1 }}
                className={cn(
                  "w-10 h-10 rounded-full flex items-center justify-center transition-all",
                  "border-2",
                  step.status === 'complete' && [
                    `bg-category-${category}`,
                    `border-category-${category}`,
                    "text-white"
                  ],
                  step.status === 'current' && [
                    "bg-background",
                    `border-category-${category}`,
                    `text-category-${category}`,
                    "shadow-lg"
                  ],
                  step.status === 'upcoming' && [
                    "bg-muted",
                    "border-border",
                    "text-muted-foreground"
                  ]
                )}
              >
                {step.status === 'complete' ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <span className="text-sm font-semibold">{index + 1}</span>
                )}
              </motion.div>
              
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: index * 0.1 + 0.1 }}
                className={cn(
                  "text-xs text-center font-medium transition-colors",
                  step.status === 'complete' && `text-category-${category}`,
                  step.status === 'current' && "text-foreground",
                  step.status === 'upcoming' && "text-muted-foreground"
                )}
              >
                {step.label}
              </motion.p>
            </div>
            
            {index < steps.length - 1 && (
              <div
                className={cn(
                  "h-0.5 flex-1 mx-2 transition-all",
                  index < steps.findIndex(s => s.status === 'current')
                    ? `bg-category-${category}`
                    : "bg-border"
                )}
              />
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
