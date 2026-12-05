import React from 'react';
import { motion } from 'framer-motion';
import { Flame, Trophy, Target } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useUserStreak } from '@/hooks/useUserStreak';
import { cn } from '@/lib/utils';

interface ProgressStreakProps {
  skinAnalyses: any[];
  hairAnalyses: any[];
  medicineScans: any[];
  cosmeticScans: any[];
  className?: string;
}

export const ProgressStreak: React.FC<ProgressStreakProps> = ({
  skinAnalyses,
  hairAnalyses,
  medicineScans,
  cosmeticScans,
  className
}) => {
  const streak = useUserStreak({
    skinAnalyses,
    hairAnalyses,
    medicineScans,
    cosmeticScans
  });

  if (streak.totalActiveDays === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.15 }}
    >
      <Card className={cn("border border-border bg-card", className)}>
        <CardContent className="p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <div className={cn(
                "w-8 h-8 rounded-lg flex items-center justify-center",
                streak.currentStreak >= 3 ? "bg-scoring-average/10" : "bg-muted"
              )}>
                <Flame className={cn(
                  "h-4 w-4",
                  streak.currentStreak >= 7 ? "text-scoring-poor" :
                  streak.currentStreak >= 3 ? "text-scoring-average" : "text-muted-foreground"
                )} />
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {streak.currentStreak > 0 ? `${streak.currentStreak}-Day Streak!` : 'Start Your Streak'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {streak.longestStreak > streak.currentStreak 
                    ? `Best: ${streak.longestStreak} days` 
                    : streak.currentStreak > 0 ? 'Personal best!' : 'Track daily for streaks'}
                </p>
              </div>
            </div>
            {streak.currentStreak >= 7 && (
              <Trophy className="h-5 w-5 text-scoring-average" />
            )}
          </div>

          {/* Week Progress Dots */}
          <div className="flex items-center justify-between mb-3">
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
              <div key={i} className="flex flex-col items-center gap-1">
                <div className={cn(
                  "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-all",
                  streak.weekProgress[i] 
                    ? "bg-primary text-primary-foreground" 
                    : "bg-muted text-muted-foreground"
                )}>
                  {streak.weekProgress[i] ? '✓' : day}
                </div>
              </div>
            ))}
          </div>

          {/* Next Milestone */}
          {streak.nextMilestone.daysRemaining > 0 && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border border-border">
              <Target className="h-3.5 w-3.5 text-primary flex-shrink-0" />
              <p className="text-xs text-muted-foreground">
                <span className="font-medium">{streak.nextMilestone.icon} {streak.nextMilestone.name}</span>
                {' — '}{streak.nextMilestone.daysRemaining} more {streak.nextMilestone.daysRemaining === 1 ? 'day' : 'days'} to go
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default ProgressStreak;
