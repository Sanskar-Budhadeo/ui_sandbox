import React from "react";
import { motion } from "framer-motion";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Milestone } from "@/consumer/hooks/usePatientJourneyData";
import { cn } from "@/lib/utils";
import { 
  Trophy, 
  Scan, 
  Package, 
  Sparkles, 
  Wind, 
  Heart,
  CheckCircle2
} from "lucide-react";
import { MobileCard, MobileEmptyState, MobileSectionHeader } from "@/components/ui/mobile-card";
import { ExpandableText } from "@/components/ui/expandable-text";

interface HealthMilestonesProps {
  milestones: Milestone[];
}

export const HealthMilestones: React.FC<HealthMilestonesProps> = ({ milestones }) => {
  const getIcon = (iconName: string) => {
    switch (iconName) {
      case 'scan': return <Scan className="h-4 w-4" />;
      case 'package': return <Package className="h-4 w-4" />;
      case 'sparkles': return <Sparkles className="h-4 w-4" />;
      case 'wind': return <Wind className="h-4 w-4" />;
      case 'heart': return <Heart className="h-4 w-4" />;
      case 'trophy': return <Trophy className="h-4 w-4" />;
      default: return <Trophy className="h-4 w-4" />;
    }
  };

  const completedCount = milestones.filter(m => m.completed).length;
  const totalCount = milestones.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="space-y-3"
    >
      <MobileSectionHeader 
        title="Milestones" 
        action={
          <Badge variant="secondary" className="text-xs h-5 font-normal">
            {completedCount}/{totalCount}
          </Badge>
        }
      />

      {milestones.length > 0 ? (
        <div className="space-y-2">
          {milestones.map((milestone, index) => (
            <motion.div
              key={milestone.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: index * 0.05 }}
            >
              <MobileCard 
                className={cn(
                  milestone.completed && "border-scoring-excellent/30 bg-scoring-excellent/5"
                )}
              >
                <div className="flex items-center gap-3">
                  {/* Icon */}
                  <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                    milestone.completed 
                      ? "bg-scoring-excellent text-white" 
                      : "bg-muted text-muted-foreground"
                  )}>
                    {milestone.completed ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      getIcon(milestone.icon)
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className={cn(
                        "font-medium text-sm truncate",
                        milestone.completed ? "text-scoring-excellent" : "text-foreground"
                      )}>
                        {milestone.title}
                      </h4>
                      <span className="text-xs text-muted-foreground shrink-0">
                        {milestone.progress}/{milestone.target}
                      </span>
                    </div>
                    <ExpandableText 
                      text={milestone.description}
                      maxLines={1}
                      className="mb-2"
                    />
                    <Progress 
                      value={(milestone.progress / milestone.target) * 100} 
                      className={cn(
                        "h-1.5",
                        milestone.completed && "[&>div]:bg-scoring-excellent"
                      )}
                    />
                  </div>
                </div>
              </MobileCard>
            </motion.div>
          ))}
        </div>
      ) : (
        <MobileEmptyState
          icon={<Trophy />}
          title="No milestones yet"
          description="Start your health journey to unlock achievements"
        />
      )}
    </motion.div>
  );
};
