import React from 'react';
import { SkinAnalysis, SkinConcern, CareRecommendation } from '@/types/skin-analysis';
import { ConsumerSkinScore } from './ConsumerSkinScore';
import { ConsumerKeyFindings } from './ConsumerKeyFindings';
import { ConsumerConcernsList } from './ConsumerConcernsList';
import { ConsumerCarePlan } from './ConsumerCarePlan';
import { ConsumerLifestyleTips } from './ConsumerLifestyleTips';
import { ConsumerRecommendedIngredients } from './ConsumerRecommendedIngredients';
import { ConsumerSkinDetailedScores } from './ConsumerSkinDetailedScores';
import { ConsumerFaceZoneMap } from './ConsumerFaceZoneMap';
import { ConsumerEnvironmentalRisk } from './ConsumerEnvironmentalRisk';
import { ConsumerAntiAgingInsights } from './ConsumerAntiAgingInsights';

interface ConsumerSkinReportProps {
  analysis: SkinAnalysis;
  imageUrl?: string | null;
}

const extractRoutines = (recommendations: CareRecommendation[]): { morning: string[]; evening: string[]; weekly: string[] } => {
  const morning: string[] = [];
  const evening: string[] = [];
  const weekly: string[] = [];
  
  recommendations.forEach(rec => {
    // Guard against undefined or null recommendation text
    if (!rec?.recommendation) return;
    
    const text = rec.recommendation.toLowerCase();
    if (text.includes('morning') || text.includes('am ') || text.includes('spf') || text.includes('sunscreen') || text.includes('vitamin c')) {
      morning.push(rec.recommendation);
    } else if (text.includes('evening') || text.includes('night') || text.includes('pm ') || text.includes('retinol') || text.includes('before bed')) {
      evening.push(rec.recommendation);
    } else if (text.includes('weekly') || text.includes('once a week') || text.includes('mask') || text.includes('exfoliat')) {
      weekly.push(rec.recommendation);
    } else if (rec.priority >= 7) {
      // High priority goes to morning
      morning.push(rec.recommendation);
    } else {
      evening.push(rec.recommendation);
    }
  });
  
  // Add defaults if empty
  if (morning.length === 0) {
    morning.push('Gentle cleanser', 'Moisturizer', 'Sunscreen SPF 30+');
  }
  if (evening.length === 0) {
    evening.push('Double cleanse', 'Treatment serum', 'Night moisturizer');
  }
  
  return { morning, evening, weekly };
};

const pickTip = (value: unknown): string | null => {
  // Some analyses store recommendations as arrays of strings; others as a
  // single sentence. Indexing a string returns a single character, which is
  // why the UI previously showed letters like "D F A I" instead of tips.
  if (Array.isArray(value)) {
    const first = value.find((v) => typeof v === 'string' && v.trim().length > 0);
    return typeof first === 'string' ? first : null;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value;
  }
  return null;
};

const extractLifestyleTips = (analysis: SkinAnalysis): string[] => {
  const tips: string[] = [];

  if (analysis.lifestyle_recommendations) {
    const lr = analysis.lifestyle_recommendations as any;
    const hydration = pickTip(lr.hydration);
    const diet = pickTip(lr.diet);
    const sleep = pickTip(lr.sleep);
    const stress = pickTip(lr.stress_management ?? lr.stress);
    const exercise = pickTip(lr.exercise);
    [hydration, diet, sleep, stress, exercise].forEach((t) => {
      if (t) tips.push(t);
    });
  }

  // Add generic tips if needed
  if (tips.length < 3) {
    const defaultTips = [
      'Drink 8 glasses of water daily for skin hydration',
      'Get 7-8 hours of sleep for skin repair',
      'Apply SPF 30+ sunscreen daily, even indoors',
      'Avoid touching your face to prevent bacteria transfer'
    ];
    tips.push(...defaultTips.slice(0, 4 - tips.length));
  }

  return tips.slice(0, 5);
};

const generateSummary = (analysis: SkinAnalysis): string => {
  const score = analysis.overall_health_score;
  const skinType = analysis.skin_type || 'unknown';
  const hydration = analysis.hydration_level;
  
  let summary = `Your ${skinType} skin has an overall health score of ${score}/100. `;
  
  if (hydration >= 70) {
    summary += 'Your hydration levels are looking good! ';
  } else if (hydration >= 50) {
    summary += 'Your skin could use a hydration boost. ';
  } else {
    summary += 'Focus on increasing hydration is recommended. ';
  }
  
  if (analysis.anti_aging_analysis?.biological_age) {
    const bioAge = analysis.anti_aging_analysis.biological_age;
    summary += `Your skin age is estimated at ~${bioAge} years.`;
  }
  
  return summary;
};

export const ConsumerSkinReport: React.FC<ConsumerSkinReportProps> = ({ analysis, imageUrl }) => {
  if (!analysis) {
    return (
      <div className="p-4 text-center">
        <p className="text-muted-foreground">No skin analysis data available.</p>
      </div>
    );
  }

  const routines = extractRoutines(analysis.care_recommendations || []);
  const lifestyleTips = extractLifestyleTips(analysis);
  const summary = generateSummary(analysis);
  
  // Parse skin_concerns - they may come as JSON strings or objects
  const rawConcerns = analysis.skin_concerns || [];
  const concerns: SkinConcern[] = rawConcerns.map((c: any) => {
    if (typeof c === 'string') {
      try {
        return JSON.parse(c);
      } catch {
        return { concern: c, severity: 50 };
      }
    }
    return c;
  }).filter((c: any) => c && c.concern);
  
  // Derive positives and improvements
  const positives: string[] = [];
  const improvements: string[] = [];
  
  if (analysis.hydration_level >= 70) positives.push('Good hydration levels');
  if (analysis.elasticity_score >= 70) positives.push('Healthy skin elasticity');
  if (analysis.barrier_strength?.toLowerCase().includes('strong')) positives.push('Strong skin barrier');
  
  if (analysis.hydration_level < 60) improvements.push('Boost moisture levels');
  if (concerns.length > 0) {
    improvements.push(...concerns.slice(0, 2).map(c => `Address ${(c.concern || '').toLowerCase().replace(/_/g, ' ')}`));
  }

  // Check for enhanced data availability
  const hasDetailedScores = !!analysis.comprehensive_scores;
  const hasFaceZoneMap = !!analysis.facial_zone_map;
  const hasEnvironmentalData = !!analysis.environmental_impact;
  const hasAntiAgingData = !!analysis.anti_aging_analysis;

  return (
    <div className="space-y-4 px-3 sm:px-4 py-4">
      {/* Section 1: Score Hero */}
      <ConsumerSkinScore analysis={analysis} />
      
      {/* Section 2: What We Noticed */}
      <ConsumerKeyFindings
        title="What We Noticed"
        positives={positives}
        improvements={improvements}
        summary={summary}
      />
      
      {/* Section 3: Top Concerns */}
      <ConsumerConcernsList
        concerns={concerns}
        variant="skin"
        maxItems={4}
      />
      
      {/* Section 4: Detailed Scores (Expandable) */}
      {hasDetailedScores && (
        <ConsumerSkinDetailedScores scores={analysis.comprehensive_scores} />
      )}
      
      {/* Section 5: Face Zone Map */}
      {hasFaceZoneMap && (
        <ConsumerFaceZoneMap zoneMap={analysis.facial_zone_map} />
      )}
      
      {/* Section 6: Environmental Protection */}
      {hasEnvironmentalData && (
        <ConsumerEnvironmentalRisk environmentalImpact={analysis.environmental_impact} />
      )}
      
      {/* Section 7: Anti-Aging Insights */}
      {hasAntiAgingData && (
        <ConsumerAntiAgingInsights antiAgingAnalysis={analysis.anti_aging_analysis} />
      )}
      
      {/* Section 8: Your Skincare Plan */}
      <ConsumerCarePlan
        variant="skin"
        morningRoutine={routines.morning.slice(0, 4)}
        eveningRoutine={routines.evening.slice(0, 4)}
        weeklyTreatments={routines.weekly.slice(0, 2)}
      />
      
      {/* Section 9: Key Ingredients For You */}
      {analysis.recommended_ingredients && analysis.recommended_ingredients.length > 0 && (
        <ConsumerRecommendedIngredients
          ingredients={analysis.recommended_ingredients}
          maxItems={5}
        />
      )}
      
      {/* Section 10: Lifestyle Tips */}
      <ConsumerLifestyleTips
        tips={lifestyleTips}
        variant="skin"
      />
    </div>
  );
};
