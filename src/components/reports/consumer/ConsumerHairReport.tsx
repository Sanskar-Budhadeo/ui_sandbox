import React from 'react';
import { HairAnalysis } from '@/types/hair-analysis';
import { ConsumerHairScore } from './ConsumerHairScore';
import { ConsumerKeyFindings } from './ConsumerKeyFindings';
import { ConsumerConcernsList } from './ConsumerConcernsList';
import { ConsumerCarePlan } from './ConsumerCarePlan';
import { ConsumerLifestyleTips } from './ConsumerLifestyleTips';
import { ConsumerRecommendedIngredients } from './ConsumerRecommendedIngredients';
import { ConsumerHeatStylingGuide } from './ConsumerHeatStylingGuide';
import { ConsumerWashFrequency } from './ConsumerWashFrequency';

interface ConsumerHairReportProps {
  analysis: HairAnalysis;
}

const extractConcerns = (analysis: HairAnalysis): Array<{ concern: string; severity: number }> => {
  const concerns: Array<{ concern: string; severity: number }> = [];
  
  // Damage level
  if (analysis.damage_level) {
    const severity = analysis.damage_level.toLowerCase().includes('high') || analysis.damage_level.toLowerCase().includes('significant') ? 8 :
                     analysis.damage_level.toLowerCase().includes('moderate') ? 5 :
                     analysis.damage_level.toLowerCase().includes('low') || analysis.damage_level.toLowerCase().includes('minimal') ? 2 : 4;
    if (severity > 2) {
      concerns.push({ concern: `Damage Level: ${analysis.damage_level}`, severity });
    }
  }
  
  // Scalp condition
  if (analysis.scalp_condition && !analysis.scalp_condition.toLowerCase().includes('healthy')) {
    const severity = analysis.scalp_condition.toLowerCase().includes('severe') ? 8 :
                     analysis.scalp_condition.toLowerCase().includes('irritat') ? 6 : 4;
    concerns.push({ concern: `Scalp: ${analysis.scalp_condition}`, severity });
  }
  
  // Hydration
  if (analysis.hydration_score && analysis.hydration_score < 50) {
    concerns.push({ concern: 'Low Hydration', severity: Math.round((100 - analysis.hydration_score) / 10) });
  }
  
  // Breakage
  if (analysis.breakage_rate && analysis.breakage_rate > 30) {
    concerns.push({ concern: 'Elevated Breakage', severity: Math.min(Math.round(analysis.breakage_rate / 10), 10) });
  }

  // Porosity issues
  if (analysis.porosity && (analysis.porosity.toLowerCase().includes('high') || analysis.porosity.toLowerCase().includes('low'))) {
    concerns.push({ concern: `${analysis.porosity} Porosity`, severity: 4 });
  }
  
  return concerns.sort((a, b) => b.severity - a.severity).slice(0, 4);
};

const extractLifestyleTips = (analysis: HairAnalysis): string[] => {
  const tips: string[] = [];
  
  // From lifestyle_recommendations
  if (analysis.lifestyle_recommendations) {
    tips.push(...analysis.lifestyle_recommendations.map(rec => rec.recommendation).slice(0, 3));
  }
  
  // From care_tips
  if (analysis.care_tips && tips.length < 4) {
    tips.push(...analysis.care_tips.slice(0, 4 - tips.length));
  }
  
  // From actionable_insights
  if (analysis.actionable_insights?.lifestyle_adjustments && tips.length < 4) {
    tips.push(...analysis.actionable_insights.lifestyle_adjustments.slice(0, 4 - tips.length));
  }
  
  return tips.slice(0, 5);
};

export const ConsumerHairReport: React.FC<ConsumerHairReportProps> = ({ analysis }) => {
  if (!analysis) {
    return (
      <div className="p-4 text-center">
        <p className="text-muted-foreground">No hair analysis data available.</p>
      </div>
    );
  }

  const concerns = extractConcerns(analysis);
  const lifestyleTips = extractLifestyleTips(analysis);
  
  // Key findings
  const positives = analysis.section_rationales?.positive_aspects || [];
  const improvements = analysis.section_rationales?.improvement_areas || [];
  const summary = analysis.section_rationales?.assessment_reasoning || 
                  analysis.score_explanations?.overall_health_explanation;

  return (
    <div className="space-y-4 px-3 sm:px-4 py-4">
      {/* Section 1: Score Hero */}
      <ConsumerHairScore analysis={analysis} />
      
      {/* Section 2: What We Found */}
      <ConsumerKeyFindings
        title="What We Found"
        positives={positives}
        improvements={improvements}
        summary={summary}
      />
      
      {/* Section 3: Top Concerns */}
      <ConsumerConcernsList
        concerns={concerns}
        variant="hair"
        maxItems={4}
      />
      
      {/* Section 4: Your Care Plan */}
      <ConsumerCarePlan
        variant="hair"
        immediateActions={analysis.actionable_insights?.immediate_actions || analysis.recommended_treatments?.slice(0, 4)}
        longTermGoals={analysis.actionable_insights?.long_term_goals}
        professionalRecommendations={analysis.actionable_insights?.professional_recommendations || analysis.salon_procedures}
      />
      
      {/* Section 5: Heat Styling Guide (NEW) */}
      <ConsumerHeatStylingGuide
        heatInfo={{
          damageLevel: analysis.damage_level,
          hairType: analysis.hair_type
        }}
      />
      
      {/* Section 6: Wash Frequency (NEW) */}
      <ConsumerWashFrequency
        washInfo={{
          scalpCondition: analysis.scalp_condition,
          hairType: analysis.hair_type,
          oilProduction: analysis.enhanced_scalp_metrics?.oil_production_balance 
            ? (analysis.enhanced_scalp_metrics.oil_production_balance > 70 ? 'high' : 
               analysis.enhanced_scalp_metrics.oil_production_balance < 40 ? 'low' : 'normal')
            : undefined
        }}
      />
      
      {/* Section 7: Recommended Ingredients */}
      {analysis.ingredient_explanations && analysis.ingredient_explanations.length > 0 && (
        <ConsumerRecommendedIngredients
          ingredients={analysis.ingredient_explanations.map(ing => ({
            name: ing.ingredient,
            benefit: ing.benefit || ing.function
          }))}
          maxItems={5}
        />
      )}
      
      {/* Section 8: Lifestyle Tips */}
      <ConsumerLifestyleTips
        tips={lifestyleTips}
        variant="hair"
      />
    </div>
  );
};
