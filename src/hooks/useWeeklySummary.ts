import { useMemo } from 'react';
import { startOfWeek, subWeeks, isAfter } from 'date-fns';

interface AnalysisData {
  id: string;
  created_at: string;
  overall_health_score?: number;
  reports?: Array<{ safety_score?: number | null }>;
}

interface WeeklySummaryInput {
  skinAnalyses: AnalysisData[];
  hairAnalyses: AnalysisData[];
  medicineScans: AnalysisData[];
  cosmeticScans: AnalysisData[];
}

interface WeeklySummary {
  totalScansThisWeek: number;
  totalScansLastWeek: number;
  skinScoreChange: number | null;
  hairScoreChange: number | null;
  topImprovement: {
    category: string;
    improvement: number;
    label: string;
  } | null;
  hasData: boolean;
}

export const useWeeklySummary = (data: WeeklySummaryInput): WeeklySummary => {
  return useMemo(() => {
    const now = new Date();
    const thisWeekStart = startOfWeek(now, { weekStartsOn: 1 });
    const lastWeekStart = subWeeks(thisWeekStart, 1);
    
    const allItems = [
      ...data.skinAnalyses.map(a => ({ ...a, type: 'skin' })),
      ...data.hairAnalyses.map(a => ({ ...a, type: 'hair' })),
      ...data.medicineScans.map(a => ({ ...a, type: 'medicine' })),
      ...data.cosmeticScans.map(a => ({ ...a, type: 'cosmetic' }))
    ];
    
    const thisWeekItems = allItems.filter(item => 
      isAfter(new Date(item.created_at), thisWeekStart)
    );
    
    const lastWeekItems = allItems.filter(item => {
      const date = new Date(item.created_at);
      return isAfter(date, lastWeekStart) && !isAfter(date, thisWeekStart);
    });
    
    // Calculate score changes
    const getLatestScore = (items: AnalysisData[], type: 'health' | 'safety'): number | null => {
      if (items.length === 0) return null;
      const sorted = [...items].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      if (type === 'health') {
        return sorted[0]?.overall_health_score ?? null;
      }
      return sorted[0]?.reports?.[0]?.safety_score ?? null;
    };
    
    const getPreviousScore = (items: AnalysisData[], type: 'health' | 'safety'): number | null => {
      if (items.length < 2) return null;
      const sorted = [...items].sort((a, b) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      if (type === 'health') {
        return sorted[1]?.overall_health_score ?? null;
      }
      return sorted[1]?.reports?.[0]?.safety_score ?? null;
    };
    
    const latestSkinScore = getLatestScore(data.skinAnalyses, 'health');
    const prevSkinScore = getPreviousScore(data.skinAnalyses, 'health');
    const skinChange = latestSkinScore !== null && prevSkinScore !== null 
      ? latestSkinScore - prevSkinScore 
      : null;
    
    const latestHairScore = getLatestScore(data.hairAnalyses, 'health');
    const prevHairScore = getPreviousScore(data.hairAnalyses, 'health');
    const hairChange = latestHairScore !== null && prevHairScore !== null 
      ? latestHairScore - prevHairScore 
      : null;
    
    // Find top improvement
    const improvements = [
      { category: 'skin', improvement: skinChange ?? 0, label: 'Skin Health' },
      { category: 'hair', improvement: hairChange ?? 0, label: 'Hair Health' },
    ].filter(i => i.improvement > 0);
    
    const topImprovement = improvements.length > 0
      ? improvements.reduce((a, b) => a.improvement > b.improvement ? a : b)
      : null;
    
    return {
      totalScansThisWeek: thisWeekItems.length,
      totalScansLastWeek: lastWeekItems.length,
      skinScoreChange: skinChange,
      hairScoreChange: hairChange,
      topImprovement,
      hasData: allItems.length > 0
    };
  }, [data.skinAnalyses, data.hairAnalyses, data.medicineScans, data.cosmeticScans]);
};
