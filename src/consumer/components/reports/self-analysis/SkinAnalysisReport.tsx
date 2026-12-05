/* eslint-disable no-restricted-syntax -- standalone screen with no portal header; its own title is intentional */
import React from 'react';
import { SkinAnalysis, SkinConcern, IngredientExplanation, TimelineGoal } from '@/types/skin-analysis';
import { format } from 'date-fns';
import { AntiAgingAnalysis } from '@/components/reports/sections/AntiAgingAnalysis';
import { EnvironmentalImpactAnalysis } from '@/components/reports/sections/EnvironmentalImpactAnalysis';
import { TreatmentTimeline } from '@/components/reports/sections/TreatmentTimeline';
import { FullLifestyleRecommendations } from '@/components/reports/sections/FullLifestyleRecommendations';
import { DetailedMetricsTable } from '@/components/reports/sections/DetailedMetricsTable';
import { FacialZoneMapVisual } from '@/components/reports/sections/FacialZoneMapVisual';
import { ScoreRangeIndicator } from '@/components/ui/ScoreRangeIndicator';
import { ScoreMetricCard } from '@/components/ui/ScoreMetricCard';
import { ComprehensiveSkinScoreCard } from '@/components/reports/skin/ComprehensiveSkinScoreCard';
import { SkinScoreSummary } from '@/components/reports/skin/SkinScoreSummary';
import { useReportLayout } from '@/hooks/useReportLayout';


const getConcernKeywords = (concern: string): string[] => {
    if (!concern) return [];
    const c = concern.toLowerCase().replace(/_/g, ' ');

    if (c.includes('acne') || c.includes('pore') || c.includes('comedone')) {
        return ['acne', 'pore', 'comedone', 'breakout', 'blemish', 'salicylic', 'benzoyl peroxide', 'clogged'];
    }
    if (c.includes('hydrat') || c.includes('dry') || c.includes('dehydrat')) {
        return ['hydrat', 'dry', 'dehydrat', 'moistu', 'hyaluronic', 'ceramide', 'glycerin', 'barrier'];
    }
    if (c.includes('aging') || c.includes('wrinkle') || c.includes('fine line') || c.includes('elasticity') || c.includes('firmness')) {
        return ['aging', 'wrinkle', 'fine line', 'elasticity', 'firmness', 'collagen', 'retinol', 'retinoid', 'peptide', 'antioxidant'];
    }
    if (c.includes('pigment') || c.includes('uneven') || c.includes('dark spot') || c.includes('sun damage')) {
        return ['pigment', 'uneven', 'dark spot', 'sun damage', 'brighten', 'vitamin c', 'niacinamide', 'spf', 'sunscreen', 'hyperpigmentation'];
    }
    if (c.includes('sensitiv') || c.includes('redness') || c.includes('irritat')) {
        return ['sensitiv', 'redness', 'irritat', 'sooth', 'calm', 'gentle', 'inflammatory'];
    }
    if (c.includes('oily') || c.includes('sebum')) {
        return ['oily', 'sebum', 'mattifying', 'shine'];
    }
    return [c];
};

const textContainsKeywords = (text: string | undefined, keywords: string[]): boolean => {
    if (!text) return false;
    const lowerText = text.toLowerCase();
    return keywords.some(kw => lowerText.includes(kw));
};

const SectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="text-2xl font-bold border-b-2 border-border pb-3 mb-6 uppercase tracking-wider text-foreground">
    {children}
  </h2>
);

const SubSectionTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h4 className="font-bold mt-4 mb-2 text-foreground">{children}</h4>
);

const MetricItem: React.FC<{ 
  label: string, 
  value: string | number | undefined,
  score?: number,
  displayScore?: string,
  category?: string,
  metricType?: string 
}> = ({ label, value, score, displayScore, category = 'skin', metricType = 'general' }) => {
  if (typeof score === 'number' && score >= 0 && score <= 100) {
    return (
      <div className="p-2 bg-muted rounded-md border border-border min-w-0 flex-shrink-0">
        <ScoreRangeIndicator 
          score={score}
          category={category as any}
          metricType={metricType}
          label={label}
          variant="compact"
          size="sm"
          showProgress={false}
          showDescription={false}
        />
      </div>
    );
  }
  
  return (
    <div className="p-2 bg-muted rounded-md border border-border min-w-0 flex-shrink-0 flex flex-col">
      <p className="text-xs sm:text-sm text-muted-foreground leading-tight mb-1">{label}</p>
      <p className="text-sm sm:text-base lg:text-lg font-semibold text-foreground leading-tight">
        {displayScore || value || 'N/A'}
      </p>
    </div>
  );
};

const ExecutiveSummary: React.FC<{ analysis: SkinAnalysis }> = ({ analysis }) => (
  <section className="mb-6 sm:mb-12 break-inside-avoid">
    <SectionTitle>Executive Summary</SectionTitle>
    <div className="space-y-2 sm:space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 print:grid-cols-4">
        <MetricItem 
          label="Overall Score" 
          value={`${analysis.overall_health_score}/100`}
          score={analysis.overall_health_score}
          displayScore={analysis.display_scores?.overall_health_score}
          category="skin"
          metricType="overall_health"
        />
        <MetricItem label="Skin Type" value={analysis.skin_type} />
        <MetricItem 
          label="Est. Biological Age" 
          value={analysis.anti_aging_analysis?.biological_age ? `${analysis.anti_aging_analysis.biological_age} years` : 'N/A'}
          displayScore={analysis.display_scores?.biological_age}
        />
        <MetricItem label="Barrier Strength" value={analysis.barrier_strength} />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3 print:grid-cols-4">
        <MetricItem
          label="Hydration" 
          value={`${analysis.hydration_level}%`}
          score={analysis.hydration_level}
          displayScore={analysis.display_scores?.hydration_level}
          category="skin"
          metricType="hydration"
        />
        <MetricItem 
          label="Elasticity" 
          value={`${analysis.elasticity_score}/100`}
          score={analysis.elasticity_score}
          displayScore={analysis.display_scores?.elasticity_score}
          category="skin"
          metricType="elasticity"
        />
        <MetricItem 
          label="Pigmentation" 
          value={`${analysis.pigmentation_score}/100`}
          score={analysis.pigmentation_score}
          displayScore={analysis.display_scores?.pigmentation_score}
          category="skin"
          metricType="pigmentation"
        />
        <MetricItem 
          label="Collagen Score" 
          value={`${analysis.anti_aging_analysis?.collagen_score || 0}/100`}
          score={analysis.anti_aging_analysis?.collagen_score}
          displayScore={analysis.display_scores?.collagen_score}
          category="skin"
          metricType="collagen"
        />
      </div>
    </div>
  </section>
);

const ProblemSolutionSection: React.FC<{ concern: SkinConcern, analysis: SkinAnalysis }> = ({ concern, analysis }) => {
  if (!concern || typeof concern.concern !== 'string') return null;
  
  const { 
    facial_zone_map,
    care_recommendations,
    ingredient_explanations,
    treatment_timeline,
    lifestyle_recommendations,
  } = analysis;

  const concernName = concern.concern.toLowerCase().replace(/_/g, ' ');
  const keywords = getConcernKeywords(concern.concern);

  const locations: string[] = [];
  if (facial_zone_map) {
    for (const [zone, data] of Object.entries(facial_zone_map)) {
      if (zone !== 'priority_zones' && data && Array.isArray(data.concerns)) {
        if (data.concerns.some(c => textContainsKeywords(c, keywords))) {
          locations.push(zone.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()));
        }
      }
    }
  }

  const treatments = (care_recommendations || [])
    .filter(rec => textContainsKeywords(rec.recommendation, keywords))
    .map(rec => rec.recommendation);

  const ingredients = (ingredient_explanations || [])
    .filter(exp => textContainsKeywords(exp.mechanism, keywords) || textContainsKeywords(exp.ingredient, keywords));
    
  const timelineGoals = [
    ...(treatment_timeline?.short_term || []),
    ...(treatment_timeline?.medium_term || []),
    ...(treatment_timeline?.long_term || [])
  ].filter(goal => textContainsKeywords(goal.focus_area, keywords) || textContainsKeywords(goal.goal, keywords));

  const getLifestyleRecs = () => {
    if(!lifestyle_recommendations) return [];
    let recs: string[] = [];
    
    if (keywords.some(k => ['hydrat', 'dry', 'dehydrat'].includes(k))) {
      recs.push(...(lifestyle_recommendations.hydration || []));
    }
    if (keywords.some(k => ['aging', 'wrinkle', 'fine line'].includes(k)) || concernName.includes('stress')) {
      recs.push(...(lifestyle_recommendations.stress_management || []));
      recs.push(...(lifestyle_recommendations.sleep || []));
    }
    if (keywords.some(k => ['acne', 'pore', 'oily', 'sebum'].includes(k))) {
      recs.push(...(lifestyle_recommendations.diet || []));
    }
    if (keywords.some(k => ['pigment', 'sun damage'].includes(k))) {
        recs.push('Consistent use of broad-spectrum SPF 30+ is crucial.');
    }
    return [...new Set(recs)];
  }

  const lifestyleRecs = getLifestyleRecs();

  return (
    <div className="border-t border-border pt-6 break-inside-avoid">
      <h3 className="text-xl font-bold uppercase text-foreground">{concern.concern}</h3>
      <div className="mb-4">
        <ScoreRangeIndicator 
          score={Math.min(concern.severity * 10, 100)}
          category="skin"
          metricType="severity"
          variant="compact"
          size="sm"
          showProgress={true}
          showDescription={false}
        />
        <p className="text-xs text-muted-foreground mt-1">Severity: {concern.severity}/10</p>
      </div>

      {locations.length > 0 && (
        <>
          <SubSectionTitle>Affected Zones</SubSectionTitle>
          <p className="ml-4 text-muted-foreground">{locations.join(', ')}</p>
        </>
      )}

      {treatments.length > 0 && (
        <>
          <SubSectionTitle>Care Recommendations</SubSectionTitle>
          <ul className="list-disc list-inside ml-4 space-y-1 text-muted-foreground">
            {treatments.map((t, i) => <li key={i}>{t}</li>)}
          </ul>
        </>
      )}
      
      {timelineGoals.length > 0 && (
         <>
           <SubSectionTitle>Treatment Timeline & Goals</SubSectionTitle>
           <ul className="list-disc list-inside ml-4 space-y-1 text-muted-foreground">
             {timelineGoals.map((goal, i) => (
               <li key={i}>{goal.goal} (Expected improvement: {goal.expected_improvement}%)</li>
             ))}
           </ul>
         </>
      )}

      {ingredients.length > 0 && (
        <>
          <SubSectionTitle>Recommended Active Ingredients</SubSectionTitle>
          <div className="space-y-4">
            {ingredients.map((ing, i) => (
              <div key={i} className="ml-4 p-3 border-l-4 border-border bg-muted/50 rounded-r-md">
                <p className="font-bold text-foreground">{ing.ingredient}</p>
                <p className="text-sm text-muted-foreground mt-1">{ing.mechanism}</p>
                <p className="text-xs text-muted-foreground mt-2">Efficacy: {ing.efficacy}% | Application: {ing.application_time} | Timeline: {ing.timeline}</p>
                {ing.interactions && ing.interactions.length > 0 && <p className="text-xs text-scoring-average mt-1">Interactions: {ing.interactions.join(', ')}</p>}
              </div>
            ))}
          </div>
        </>
      )}
      
      {lifestyleRecs.length > 0 && (
        <>
          <SubSectionTitle>Lifestyle Adjustments</SubSectionTitle>
          <ul className="list-disc list-inside ml-4 space-y-1 text-muted-foreground">
            {lifestyleRecs.map((rec, i) => <li key={i}>{rec}</li>)}
          </ul>
        </>
      )}
    </div>
  );
};

interface ConsolidatedSkinReportProps {
  analysis: SkinAnalysis;
  imageUrl: string | null;
}

export const ConsolidatedSkinReport: React.FC<ConsolidatedSkinReportProps> = ({ analysis, imageUrl }) => {
  const { isSectionVisible, sectionLabel } = useReportLayout('consumer', 'skin');

  if (!analysis) {
    return (
      <div className="bg-card p-6 shadow-lg rounded-lg">
        <div className="text-center py-12">
          <h2 className="text-xl font-semibold text-foreground">No analysis data available</h2>
          <p className="text-muted-foreground mt-2">Please complete a face analysis first.</p>
        </div>
      </div>
    );
  }

  const formattedDate = analysis?.created_at
    ? format(new Date(analysis.created_at), "MMMM d, yyyy")
    : format(new Date(), "MMMM d, yyyy");

  const concerns = analysis.skin_concerns || [];

  return (
    <div className="bg-card w-full max-w-none font-serif text-foreground print:p-4 print:mt-0 px-3 pt-0 pb-4 sm:px-4 sm:pt-0 sm:pb-6">
      {isSectionVisible('header') && (
        <header className="text-center mb-8 print:mb-6">
          <div className="flex justify-center items-center mb-4">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">M</span>
              </div>
              <span className="text-xl font-bold text-foreground">Medikno</span>
            </div>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-wider uppercase text-foreground">Comprehensive Face Analysis</h1>
          <p className="text-sm text-muted-foreground mt-1">Generated on: {formattedDate}</p>
        </header>
      )}

      <main>
        {isSectionVisible('scores') && (
          <>
            <ExecutiveSummary analysis={analysis} />

            {analysis.comprehensive_scores && (
              <section className="mt-4 sm:mt-8">
                <SectionTitle>{sectionLabel('scores', 'Comprehensive Skin Assessment')}</SectionTitle>
                <div className="space-y-3 sm:space-y-6">
                  <SkinScoreSummary scores={analysis.comprehensive_scores} />
                  <ComprehensiveSkinScoreCard scores={analysis.comprehensive_scores} />
                </div>
              </section>
            )}
          </>
        )}

        {isSectionVisible('zones') && (
          <div className="space-y-4 sm:space-y-8">
              <div className="w-full">
                  <FacialZoneMapVisual 
                    facialZoneMap={analysis.facial_zone_map} 
                    imageUrl={imageUrl}
                    comprehensiveScores={analysis.comprehensive_scores}
                  />
              </div>
              <div className="w-full">
                   <DetailedMetricsTable analysis={analysis} />
              </div>
          </div>
        )}

        {isSectionVisible('concerns') && (
          <section className="mt-4 sm:mt-8">
            <SectionTitle>{sectionLabel('concerns', 'Identified Concerns & Personalized Plan')}</SectionTitle>
            <div className="space-y-4 sm:space-y-8 print:space-y-6">
              {concerns.length > 0 ? (
                concerns.sort((a,b) => b.severity - a.severity).map((concern, index) => (
                  <ProblemSolutionSection key={index} concern={concern} analysis={analysis} />
                ))
              ) : (
                <p className="text-muted-foreground p-4 bg-muted rounded-md">No specific skin concerns were identified in this analysis. Your skin shows a healthy balance.</p>
              )}
            </div>
          </section>
        )}
        
        {isSectionVisible('recommendations') && (
          <div className="mt-4 sm:mt-8 space-y-4 sm:space-y-8">
              {analysis.anti_aging_analysis && (
                  <div>
                      <AntiAgingAnalysis antiAgingData={analysis.anti_aging_analysis} />
                  </div>
              )}

              {analysis.environmental_impact && (
                  <div>
                      <EnvironmentalImpactAnalysis environmentalData={analysis.environmental_impact} />
                  </div>
              )}
              
              {analysis.treatment_timeline && (
                  <div>
                      <TreatmentTimeline timelineData={analysis.treatment_timeline} />
                  </div>
              )}

              {analysis.lifestyle_recommendations && (
                 <div>
                     <FullLifestyleRecommendations recommendations={analysis.lifestyle_recommendations} />
                 </div>
              )}
          </div>
        )}
      </main>
    </div>
  );
};

