// AI Profile Analysis utilities for generating intelligent insights

// Score status helper using correct Medikno scoring ranges
export const getScoreStatus = (score: number) => {
  if (score >= 85) return { 
    label: 'Excellent', 
    color: 'text-scoring-excellent', 
    bg: 'bg-scoring-excellent/10',
    bgSolid: 'bg-scoring-excellent'
  };
  if (score >= 70) return { 
    label: 'Good', 
    color: 'text-scoring-good', 
    bg: 'bg-scoring-good/10',
    bgSolid: 'bg-scoring-good'
  };
  if (score >= 50) return { 
    label: 'Average', 
    color: 'text-scoring-average', 
    bg: 'bg-scoring-average/10',
    bgSolid: 'bg-scoring-average'
  };
  if (score >= 30) return { 
    label: 'Poor', 
    color: 'text-scoring-poor', 
    bg: 'bg-scoring-poor/10',
    bgSolid: 'bg-scoring-poor'
  };
  return { 
    label: 'Critical', 
    color: 'text-scoring-critical', 
    bg: 'bg-scoring-critical/10',
    bgSolid: 'bg-scoring-critical'
  };
};

export interface HealthTrend {
  metric: string;
  direction: 'improving' | 'declining' | 'stable';
  change: number;
  confidence: number;
}

export interface AIProfile {
  userId: string;
  profileType: 'skin' | 'hair';
  healthJourney: string;
  overallScore: number;
  trends: HealthTrend[];
  insights: string[];
  recommendations: string[];
  riskFactors: string[];
  nextSteps: string[];
  confidence: number;
  lastAnalyzed: string;
}

// Skin-specific analysis
export const generateSkinProfile = (analyses: any[]): AIProfile | null => {
  if (!analyses || analyses.length === 0) return null;

  const latest = analyses[0];
  const previous = analyses[1];
  
  // Determine health journey based on patterns
  const getHealthJourney = (): string => {
    const concerns = latest.skin_concerns || [];
    const primaryConcern = concerns[0]?.concern?.toLowerCase() || '';
    
    if (primaryConcern.includes('acne')) return 'Acne Management Journey';
    if (primaryConcern.includes('aging') || latest.anti_aging_analysis?.biological_age > 30) return 'Anti-Aging Focus';
    if (latest.hydration_level < 40) return 'Hydration Recovery';
    if (concerns.length > 3) return 'Comprehensive Care Path';
    return 'Maintenance & Prevention';
  };

  // Calculate trends
  const calculateTrends = (): HealthTrend[] => {
    if (!previous) return [];
    
    const trends: HealthTrend[] = [];
    
    if (latest.hydration_level && previous.hydration_level) {
      const change = latest.hydration_level - previous.hydration_level;
      trends.push({
        metric: 'Hydration',
        direction: change > 5 ? 'improving' : change < -5 ? 'declining' : 'stable',
        change: Math.abs(change),
        confidence: 0.85
      });
    }
    
    if (latest.elasticity_score && previous.elasticity_score) {
      const change = latest.elasticity_score - previous.elasticity_score;
      trends.push({
        metric: 'Elasticity',
        direction: change > 3 ? 'improving' : change < -3 ? 'declining' : 'stable',
        change: Math.abs(change),
        confidence: 0.8
      });
    }

    return trends;
  };

  // Generate AI insights
  const generateInsights = (): string[] => {
    const insights: string[] = [];
    const concerns = latest.skin_concerns || [];
    const hydration = latest.hydration_level || 0;
    const elasticity = latest.elasticity_score || 0;
    
    // Health journey insights
    if (concerns.length > 2) {
      insights.push(`Your skin shows ${concerns.length} areas of focus - a comprehensive routine will be most effective.`);
    }
    
    // Trend-based insights
    if (previous) {
      const hydrationChange = hydration - (previous.hydration_level || 0);
      if (hydrationChange > 10) {
        insights.push('Your hydration levels have significantly improved - your current routine is working well.');
      } else if (hydrationChange < -10) {
        insights.push('Hydration levels have declined - consider adding moisture-binding ingredients.');
      }
    }
    
    // Predictive insights
    if (hydration > 80 && elasticity > 75) {
      insights.push('Your skin health fundamentals are strong - focus on protection and maintenance.');
    } else if (hydration < 40 || elasticity < 50) {
      insights.push('Your skin needs targeted repair - consistency will show results in 4-6 weeks.');
    }

    return insights.slice(0, 3);
  };

  // Generate recommendations
  const generateRecommendations = (): string[] => {
    const recs: string[] = [];
    const hydration = latest.hydration_level || 0;
    const concerns = latest.skin_concerns || [];
    
    if (hydration < 50) {
      recs.push('Add hyaluronic acid serum for deep hydration');
    }
    
    if (concerns.some((c: any) => c.concern?.includes('aging'))) {
      recs.push('Incorporate retinoid for anti-aging benefits');
    }
    
    if (latest.pigmentation_score < 60) {
      recs.push('Use vitamin C for brightening and protection');
    }

    return recs;
  };

  return {
    userId: latest.user_id,
    profileType: 'skin',
    healthJourney: getHealthJourney(),
    overallScore: latest.overall_health_score || 0,
    trends: calculateTrends(),
    insights: generateInsights(),
    recommendations: generateRecommendations(),
    riskFactors: (latest.skin_concerns || []).map((c: any) => c.concern).slice(0, 2),
    nextSteps: ['Continue current routine', 'Monitor progress in 2 weeks'],
    confidence: 0.85,
    lastAnalyzed: latest.created_at
  };
};

// Hair-specific analysis
export const generateHairProfile = (analyses: any[]): AIProfile | null => {
  if (!analyses || analyses.length === 0) return null;

  const latest = analyses[0];
  const previous = analyses[1];
  
  // Determine health journey
  const getHealthJourney = (): string => {
    const healthStatus = latest.health_status?.toLowerCase() || '';
    const damage = latest.damage_level?.toLowerCase() || '';
    
    if (damage.includes('severe') || healthStatus.includes('damage')) return 'Damage Repair Journey';
    if (latest.density < 40) return 'Density Building Phase';
    if (latest.porosity === 'high') return 'Porosity Management';
    if (latest.scalp_condition?.includes('concern')) return 'Scalp Health Focus';
    return 'Strengthening & Growth';
  };

  // Calculate trends
  const calculateTrends = (): HealthTrend[] => {
    if (!previous) return [];
    
    const trends: HealthTrend[] = [];
    
    if (latest.density && previous.density) {
      const change = latest.density - previous.density;
      trends.push({
        metric: 'Density',
        direction: change > 5 ? 'improving' : change < -5 ? 'declining' : 'stable',
        change: Math.abs(change),
        confidence: 0.8
      });
    }

    return trends;
  };

  // Generate insights
  const generateInsights = (): string[] => {
    const insights: string[] = [];
    const porosity = latest.porosity || '';
    const density = latest.density || 0;
    
    if (porosity === 'high') {
      insights.push('High porosity hair needs protein treatments to fill gaps in the cuticle.');
    } else if (porosity === 'low') {
      insights.push('Low porosity hair benefits from gentle clarifying and lightweight products.');
    }
    
    if (density < 50) {
      insights.push('Focus on scalp health and growth-promoting ingredients for better density.');
    }
    
    if (previous) {
      const scoreChange = (latest.overall_health_score || 0) - (previous.overall_health_score || 0);
      if (scoreChange > 10) {
        insights.push('Your hair health is improving significantly - keep up the current routine.');
      }
    }

    return insights.slice(0, 3);
  };

  return {
    userId: latest.user_id,
    profileType: 'hair',
    healthJourney: getHealthJourney(),
    overallScore: latest.overall_health_score || 0,
    trends: calculateTrends(),
    insights: generateInsights(),
    recommendations: ['Regular protein treatments', 'Scalp massage routine', 'Protective styling'],
    riskFactors: [latest.damage_level, latest.scalp_condition].filter(Boolean),
    nextSteps: ['Monitor growth progress', 'Adjust protein-moisture balance'],
    confidence: 0.8,
    lastAnalyzed: latest.created_at
  };
};