import React from "react";
import { motion } from "framer-motion";
import { Clock, Sparkles, TrendingUp, Calendar } from "lucide-react";
import { cn } from "@/lib/utils";
import { getTimelinePhaseColors, type TimelinePhase } from "@/components/ui/status-colors";

interface ResultsTimeline {
  immediate?: string;
  shortTerm?: string; // 1-2 weeks
  mediumTerm?: string; // 4-8 weeks
  longTerm?: string; // 12+ weeks
}

interface ConsumerResultsTimelineProps {
  timeline: ResultsTimeline;
  productType?: "skin" | "hair" | "both";
}

// Helper to check if a value is a placeholder
const isPlaceholder = (value: string | undefined | null): boolean => {
  if (!value) return true;
  const lower = value.toLowerCase();
  return (
    lower.includes('not specified') ||
    lower.includes('n/a') ||
    lower.includes('not available') ||
    lower.includes('not listed') ||
    lower.includes('unknown') ||
    lower.includes('on packaging') ||
    lower.trim() === ''
  );
};

export const ConsumerResultsTimeline: React.FC<ConsumerResultsTimelineProps> = ({
  timeline,
  productType = "skin"
}) => {
  const allSteps: Array<{
    key: TimelinePhase;
    label: string;
    icon: typeof Sparkles;
    time: string;
    value: string | undefined;
  }> = [
    { key: 'immediate' as TimelinePhase, label: 'Immediate', icon: Sparkles, time: 'Right away', value: timeline.immediate },
    { key: 'shortTerm' as TimelinePhase, label: 'Short Term', icon: Clock, time: '1-2 weeks', value: timeline.shortTerm },
    { key: 'mediumTerm' as TimelinePhase, label: 'Medium Term', icon: TrendingUp, time: '4-8 weeks', value: timeline.mediumTerm },
    { key: 'longTerm' as TimelinePhase, label: 'Long Term', icon: Calendar, time: '12+ weeks', value: timeline.longTerm },
  ];
  
  const timelineSteps = allSteps.filter(step => !isPlaceholder(step.value));

  if (timelineSteps.length === 0) {
    return null; // Don't show if no valid timeline data
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card rounded-xl p-4 shadow-sm border border-border"
    >
      <h3 className="text-sm font-semibold text-muted-foreground mb-3 uppercase tracking-wide flex items-center gap-2">
        <Clock className="h-4 w-4 text-category-cosmetic" />
        When to Expect Results
      </h3>

      <div className="space-y-3">
        {timelineSteps.map((step) => {
          const Icon = step.icon;
          const phaseColors = getTimelinePhaseColors(step.key);
          
          return (
            <div
              key={step.key}
              className={cn(
                "flex items-start gap-3 p-2.5 rounded-lg border",
                phaseColors.bg,
                phaseColors.border
              )}
            >
              <div className={cn(
                "flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center",
                phaseColors.iconBg
              )}>
                <Icon className={cn("h-4 w-4", phaseColors.text)} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className={cn("text-xs font-semibold", phaseColors.text)}>{step.label}</span>
                  <span className="text-xs text-muted-foreground">({step.time})</span>
                </div>
                <p className="text-xs text-foreground mt-0.5 leading-relaxed">
                  {step.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 pt-3 border-t border-border">
        <p className="text-xs text-muted-foreground text-center">
          ⏱️ Consistency is key - use as directed for best results
        </p>
      </div>
    </motion.div>
  );
};
