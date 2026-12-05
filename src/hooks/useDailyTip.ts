import { useMemo } from 'react';

interface DailyTipContext {
  skinType?: string;
  skinScore?: number;
  hairType?: string;
  hairScore?: number;
  lastSkinAnalysis?: Date;
  lastHairAnalysis?: Date;
  concerns?: string[];
}

interface DailyTip {
  id: string;
  category: 'skin' | 'hair' | 'medicine' | 'wellness' | 'routine';
  tip: string;
  learnMorePath?: string;
  icon: string;
}

const MORNING_TIPS: DailyTip[] = [
  { id: 'am-1', category: 'skin', tip: 'Apply sunscreen as the last step of your morning skincare routine, even on cloudy days.', icon: '☀️', learnMorePath: '/scan?type=skin' },
  { id: 'am-2', category: 'skin', tip: 'Vitamin C serum is most effective in the morning to protect against free radicals.', icon: '🍊', learnMorePath: '/scan?type=skin' },
  { id: 'am-3', category: 'wellness', tip: 'Drink a glass of water first thing in the morning to kickstart hydration.', icon: '💧' },
  { id: 'am-4', category: 'hair', tip: 'Avoid brushing wet hair - it\'s more prone to breakage. Use a wide-tooth comb instead.', icon: '💇', learnMorePath: '/scan?type=hair' },
];

const AFTERNOON_TIPS: DailyTip[] = [
  { id: 'pm-1', category: 'skin', tip: 'Reapply sunscreen every 2 hours if you\'re outdoors or near windows.', icon: '🌤️', learnMorePath: '/scan?type=skin' },
  { id: 'pm-2', category: 'wellness', tip: 'Take a 5-minute break from screens to reduce eye strain and prevent tension headaches.', icon: '👁️' },
  { id: 'pm-3', category: 'medicine', tip: 'Set reminders for any afternoon medications to maintain consistent timing.', icon: '⏰', learnMorePath: '/scan?type=medicine' },
];

const EVENING_TIPS: DailyTip[] = [
  { id: 'ev-1', category: 'skin', tip: 'Double cleanse in the evening: oil-based first, then water-based cleanser.', icon: '🌙', learnMorePath: '/scan?type=skin' },
  { id: 'ev-2', category: 'skin', tip: 'Retinol works best at night. Start 2-3 times a week and build up tolerance.', icon: '✨', learnMorePath: '/scan?type=skin' },
  { id: 'ev-3', category: 'hair', tip: 'Sleep on a silk pillowcase to reduce hair friction and breakage.', icon: '😴', learnMorePath: '/scan?type=hair' },
  { id: 'ev-4', category: 'wellness', tip: 'Aim for 7-9 hours of sleep for optimal skin repair and overall health.', icon: '🛏️' },
];

const DRY_SKIN_TIPS: DailyTip[] = [
  { id: 'dry-1', category: 'skin', tip: 'Apply moisturizer within 3 minutes of washing to lock in hydration.', icon: '💦', learnMorePath: '/scan?type=skin' },
  { id: 'dry-2', category: 'skin', tip: 'Look for hyaluronic acid and ceramides in your moisturizers for dry skin.', icon: '🧴', learnMorePath: '/scan?type=skin' },
];

const OILY_SKIN_TIPS: DailyTip[] = [
  { id: 'oily-1', category: 'skin', tip: 'Don\'t skip moisturizer! Dehydrated oily skin produces more oil to compensate.', icon: '💧', learnMorePath: '/scan?type=skin' },
  { id: 'oily-2', category: 'skin', tip: 'Use niacinamide to help regulate sebum production naturally.', icon: '⚗️', learnMorePath: '/scan?type=skin' },
];

const LOW_SCORE_TIPS: DailyTip[] = [
  { id: 'low-1', category: 'wellness', tip: 'Small consistent changes lead to big improvements. Focus on one habit at a time.', icon: '🎯' },
  { id: 'low-2', category: 'skin', tip: 'A simple routine is better than a complicated one you won\'t follow.', icon: '✅', learnMorePath: '/scan?type=skin' },
];

export const useDailyTip = (context: DailyTipContext = {}) => {
  return useMemo(() => {
    const hour = new Date().getHours();
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    
    // Build a pool of relevant tips
    let tipPool: DailyTip[] = [];
    
    // Time-based tips
    if (hour < 12) {
      tipPool = [...tipPool, ...MORNING_TIPS];
    } else if (hour < 17) {
      tipPool = [...tipPool, ...AFTERNOON_TIPS];
    } else {
      tipPool = [...tipPool, ...EVENING_TIPS];
    }
    
    // Skin type specific tips
    if (context.skinType?.toLowerCase().includes('dry')) {
      tipPool = [...tipPool, ...DRY_SKIN_TIPS];
    } else if (context.skinType?.toLowerCase().includes('oily')) {
      tipPool = [...tipPool, ...OILY_SKIN_TIPS];
    }
    
    // Score-based tips
    if ((context.skinScore && context.skinScore < 60) || (context.hairScore && context.hairScore < 60)) {
      tipPool = [...tipPool, ...LOW_SCORE_TIPS];
    }
    
    // Use day of year to get a consistent tip for the whole day
    const selectedTip = tipPool[dayOfYear % tipPool.length] || MORNING_TIPS[0];
    
    return selectedTip;
  }, [context.skinType, context.skinScore, context.hairScore]);
};
