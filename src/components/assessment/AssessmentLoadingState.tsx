import React from 'react';
import { motion } from 'framer-motion';
import { Loader2, Sparkles, Brain, Scan } from 'lucide-react';
import { EnhancedCard, EnhancedCardContent } from '@/components/ui/enhanced-card';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface AssessmentLoadingStateProps {
  category: 'skin' | 'hair';
  message?: string;
}

export const AssessmentLoadingState: React.FC<AssessmentLoadingStateProps> = ({
  category,
  message = 'Analyzing your photo...',
}) => {
  const [progress, setProgress] = React.useState(0);

  React.useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 95) return prev;
        return prev + Math.random() * 15;
      });
    }, 500);

    return () => clearInterval(timer);
  }, []);

  const steps = [
    { icon: Scan, label: 'Capturing image data', delay: 0 },
    { icon: Brain, label: 'AI analysis in progress', delay: 0.2 },
    { icon: Sparkles, label: 'Generating insights', delay: 0.4 },
  ];

  return (
    <EnhancedCard variant="elevated" className="overflow-hidden">
      <EnhancedCardContent className="p-8">
        <div className="space-y-8">
          {/* Main loading indicator */}
          <div className="text-center space-y-4">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
              className={cn(
                "mx-auto w-20 h-20 rounded-full flex items-center justify-center",
                `bg-category-${category}-light`
              )}
            >
              <Loader2 className={cn("h-10 w-10", `text-category-${category}`)} />
            </motion.div>
            
            <div className="space-y-2">
              <h3 className="text-heading-lg font-semibold">
                {message}
              </h3>
              <p className="text-body-sm text-muted-foreground">
                This usually takes 10-15 seconds
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-2">
            <Progress value={progress} className="h-2" />
            <p className="text-xs text-center text-muted-foreground">
              {Math.round(progress)}% complete
            </p>
          </div>

          {/* Analysis steps */}
          <div className="space-y-3">
            {steps.map((step, index) => {
              const StepIcon = step.icon;
              const isActive = progress > (index * 33);
              
              return (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: step.delay }}
                  className={cn(
                    "flex items-center gap-3 p-3 rounded-lg transition-all",
                    isActive ? "bg-muted/50" : "opacity-50"
                  )}
                >
                  <div className={cn(
                    "p-2 rounded-lg transition-colors",
                    isActive ? `bg-category-${category}-light` : "bg-muted"
                  )}>
                    <StepIcon className={cn(
                      "h-4 w-4",
                      isActive ? `text-category-${category}` : "text-muted-foreground"
                    )} />
                  </div>
                  <span className={cn(
                    "text-sm font-medium transition-colors",
                    isActive ? "text-foreground" : "text-muted-foreground"
                  )}>
                    {step.label}
                  </span>
                  {isActive && (
                    <motion.div
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      className="ml-auto"
                    >
                      <div className="w-2 h-2 rounded-full bg-scoring-excellent" />
                    </motion.div>
                  )}
                </motion.div>
              );
            })}
          </div>
        </div>
      </EnhancedCardContent>
    </EnhancedCard>
  );
};
