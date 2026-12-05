import { useMemo } from 'react';
import { differenceInDays, startOfDay, subDays, isAfter, isBefore, isEqual } from 'date-fns';

interface AnalysisItem {
  created_at: string;
}

interface StreakInput {
  skinAnalyses: AnalysisItem[];
  hairAnalyses: AnalysisItem[];
  medicineScans: AnalysisItem[];
  cosmeticScans: AnalysisItem[];
}

interface StreakData {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  lastActivityDate: Date | null;
  weekProgress: boolean[]; // 7 days, true if active
  nextMilestone: {
    name: string;
    daysRemaining: number;
    icon: string;
  };
}

const MILESTONES = [
  { days: 3, name: 'Getting Started', icon: '🌱' },
  { days: 7, name: 'Week Warrior', icon: '🔥' },
  { days: 14, name: 'Committed', icon: '💪' },
  { days: 30, name: 'Health Champion', icon: '🏆' },
  { days: 60, name: 'Wellness Expert', icon: '⭐' },
  { days: 90, name: 'Health Master', icon: '👑' },
];

export const useUserStreak = (data: StreakInput): StreakData => {
  return useMemo(() => {
    // Collect all activity dates
    const allDates = [
      ...data.skinAnalyses.map(a => startOfDay(new Date(a.created_at))),
      ...data.hairAnalyses.map(a => startOfDay(new Date(a.created_at))),
      ...data.medicineScans.map(a => startOfDay(new Date(a.created_at))),
      ...data.cosmeticScans.map(a => startOfDay(new Date(a.created_at))),
    ];
    
    if (allDates.length === 0) {
      return {
        currentStreak: 0,
        longestStreak: 0,
        totalActiveDays: 0,
        lastActivityDate: null,
        weekProgress: Array(7).fill(false),
        nextMilestone: { name: 'Getting Started', daysRemaining: 3, icon: '🌱' }
      };
    }
    
    // Get unique dates
    const uniqueDates = [...new Set(allDates.map(d => d.getTime()))]
      .map(t => new Date(t))
      .sort((a, b) => b.getTime() - a.getTime());
    
    const today = startOfDay(new Date());
    const lastActivityDate = uniqueDates[0];
    
    // Calculate current streak
    let currentStreak = 0;
    let checkDate = today;
    
    // If last activity was today or yesterday, start counting
    const daysSinceLastActivity = differenceInDays(today, lastActivityDate);
    if (daysSinceLastActivity <= 1) {
      for (let i = 0; i < uniqueDates.length; i++) {
        const expectedDate = subDays(today, currentStreak);
        const hasActivity = uniqueDates.some(d => 
          isEqual(startOfDay(d), startOfDay(expectedDate))
        );
        
        if (hasActivity) {
          currentStreak++;
        } else if (currentStreak > 0) {
          break;
        }
      }
    }
    
    // Calculate longest streak
    let longestStreak = 0;
    let tempStreak = 1;
    
    for (let i = 0; i < uniqueDates.length - 1; i++) {
      const diff = differenceInDays(uniqueDates[i], uniqueDates[i + 1]);
      if (diff === 1) {
        tempStreak++;
        longestStreak = Math.max(longestStreak, tempStreak);
      } else {
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak, currentStreak);
    
    // Week progress (last 7 days)
    const weekProgress = Array(7).fill(false);
    for (let i = 0; i < 7; i++) {
      const checkDay = subDays(today, 6 - i);
      weekProgress[i] = uniqueDates.some(d => 
        isEqual(startOfDay(d), startOfDay(checkDay))
      );
    }
    
    // Find next milestone
    const nextMilestone = MILESTONES.find(m => m.days > currentStreak) || MILESTONES[MILESTONES.length - 1];
    const daysRemaining = Math.max(0, nextMilestone.days - currentStreak);
    
    return {
      currentStreak,
      longestStreak,
      totalActiveDays: uniqueDates.length,
      lastActivityDate,
      weekProgress,
      nextMilestone: {
        name: nextMilestone.name,
        daysRemaining,
        icon: nextMilestone.icon
      }
    };
  }, [data.skinAnalyses, data.hairAnalyses, data.medicineScans, data.cosmeticScans]);
};
