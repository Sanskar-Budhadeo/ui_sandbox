/**
 * Hair Analysis Data Extractor
 * 
 * Centralized utility for extracting and normalizing hair analysis metrics
 * from various nested JSON structures in the database.
 */

export interface ExtractedHairMetrics {
  follicularDensity: number | null;
  miniaturizationPercent: number | null;
  terminalVellusRatio: string | null;
  hairDiameterRoot: string | null;
  hairDiameterTip: string | null;
  growthPhasePercent: number | null;
  regionalScores: {
    frontal: number | null;
    crown: number | null;
    leftSide: number | null;
    rightSide: number | null;
    back: number | null;
  };
}

/**
 * Extract follicular density from trichoscopic_findings or direct fields
 */
function extractFollicularDensity(analysis: any): number | null {
  // Check trichoscopic_findings first
  if (analysis.trichoscopic_findings) {
    const density = analysis.trichoscopic_findings.follicular_density;
    if (typeof density === 'number') return density;
    if (typeof density === 'string') {
      const match = density.match(/(\d+)/);
      return match ? parseInt(match[1]) : null;
    }
  }
  
  // Check direct fields
  if (analysis.follicle_density_value) {
    return typeof analysis.follicle_density_value === 'number' 
      ? analysis.follicle_density_value 
      : parseInt(analysis.follicle_density_value);
  }
  
  if (analysis.follicle_density) {
    return typeof analysis.follicle_density === 'number'
      ? analysis.follicle_density
      : parseInt(analysis.follicle_density);
  }
  
  return null;
}

/**
 * Extract miniaturization percentage
 */
function extractMiniaturization(analysis: any): number | null {
  // Check trichoscopic_findings
  if (analysis.trichoscopic_findings?.miniaturization) {
    const mini = analysis.trichoscopic_findings.miniaturization;
    if (typeof mini === 'number') return mini;
    if (typeof mini === 'string') {
      const match = mini.match(/(\d+)/);
      return match ? parseInt(match[1]) : null;
    }
  }
  
  // Check norwood_hamilton_assessment
  if (analysis.norwood_hamilton_assessment?.miniaturization_percentage) {
    const mini = analysis.norwood_hamilton_assessment.miniaturization_percentage;
    return typeof mini === 'number' ? mini : parseInt(mini);
  }
  
  return null;
}

/**
 * Extract terminal:vellus ratio
 */
function extractTerminalVellusRatio(analysis: any): string | null {
  // Check trichoscopic_findings
  if (analysis.trichoscopic_findings?.terminal_vellus_ratio) {
    return String(analysis.trichoscopic_findings.terminal_vellus_ratio);
  }
  
  // Check norwood_hamilton_assessment
  if (analysis.norwood_hamilton_assessment?.terminal_vellus_ratio) {
    return String(analysis.norwood_hamilton_assessment.terminal_vellus_ratio);
  }
  
  return null;
}

/**
 * Extract hair diameter measurements
 */
function extractHairDiameter(analysis: any): { root: string | null; tip: string | null } {
  const root = analysis.hair_diameter_root || analysis.hair_diameter?.root || null;
  const tip = analysis.hair_diameter_tip || analysis.hair_diameter?.tip || null;
  
  return {
    root: root ? String(root) : null,
    tip: tip ? String(tip) : null
  };
}

/**
 * Extract growth phase percentage
 */
function extractGrowthPhase(analysis: any): number | null {
  if (analysis.growth_phase_percentage) {
    return typeof analysis.growth_phase_percentage === 'number'
      ? analysis.growth_phase_percentage
      : parseInt(analysis.growth_phase_percentage);
  }
  
  if (analysis.trichoscopic_findings?.anagen_percentage) {
    const anagen = analysis.trichoscopic_findings.anagen_percentage;
    return typeof anagen === 'number' ? anagen : parseInt(anagen);
  }
  
  return null;
}

/**
 * Extract regional health scores
 */
function extractRegionalScores(analysis: any): ExtractedHairMetrics['regionalScores'] {
  const regions = ['frontal', 'crown', 'left_side', 'right_side', 'back'];
  const scores: any = {
    frontal: null,
    crown: null,
    leftSide: null,
    rightSide: null,
    back: null
  };
  
  regions.forEach(region => {
    const regionData = analysis[`${region}_analysis`];
    if (regionData) {
      const score = regionData.region_health_score || 
                   regionData.health_score || 
                   regionData.overall_health_score;
      
      const key = region.replace('_', '');
      scores[key === 'leftside' ? 'leftSide' : key === 'rightside' ? 'rightSide' : region] = 
        score ? (typeof score === 'number' ? score : parseInt(score)) : null;
    }
  });
  
  return scores;
}

/**
 * Extract metrics from comprehensive hair analysis (doctor reports)
 * Aggregates data from all regional analyses
 */
function extractComprehensiveHairMetrics(analysis: any): ExtractedHairMetrics {
  const regions = ['frontal_analysis', 'crown_analysis', 'left_side_analysis', 'right_side_analysis', 'back_analysis'];
  
  // Collect all regional metrics
  const regionalData = regions
    .map(region => analysis[region])
    .filter(data => data !== null && data !== undefined);
  
  // Extract follicular density (average across regions)
  const densities = regionalData
    .map(r => r?.trichoscopic_findings?.follicular_units_per_cm2)
    .filter(d => d !== null && d !== undefined && d > 0);
  const avgDensity = densities.length > 0 
    ? Math.round(densities.reduce((a, b) => a + b, 0) / densities.length)
    : null;
  
  // Extract miniaturization (worst case)
  const miniaturizations = regionalData
    .map(r => r?.trichoscopic_findings?.miniaturization_percentage)
    .filter(m => m !== null && m !== undefined);
  const maxMiniaturization = miniaturizations.length > 0
    ? Math.max(...miniaturizations)
    : null;
  
  // Extract terminal:vellus ratio (from most affected region - lower is worse)
  const ratios = regionalData
    .map(r => r?.trichoscopic_findings?.terminal_vellus_ratio)
    .filter(r => r !== null && r !== undefined);
  const terminalVellusRatio = ratios.length > 0
    ? String(Math.min(...ratios))
    : null;
  
  // Extract hair diameter diversity as proxy for diameter measurement
  const diameterDiversity = regionalData
    .map(r => r?.trichoscopic_findings?.hair_diameter_diversity_percent)
    .filter(d => d !== null && d !== undefined);
  const avgDiameterDiversity = diameterDiversity.length > 0
    ? Math.round(diameterDiversity.reduce((a, b) => a + b, 0) / diameterDiversity.length)
    : null;
  
  return {
    follicularDensity: avgDensity,
    miniaturizationPercent: maxMiniaturization,
    terminalVellusRatio: terminalVellusRatio,
    hairDiameterRoot: avgDiameterDiversity ? `${avgDiameterDiversity}% diversity` : null,
    hairDiameterTip: null,
    growthPhasePercent: null,
    regionalScores: extractRegionalScores(analysis)
  };
}

/**
 * Main extraction function - returns all metrics
 * Auto-detects if this is comprehensive analysis (doctor report) or single analysis (consumer report)
 */
export function extractHairMetrics(analysis: any): ExtractedHairMetrics {
  // Detect if this is comprehensive analysis (doctor report)
  if (analysis?.frontal_analysis || analysis?.crown_analysis) {
    return extractComprehensiveHairMetrics(analysis);
  }
  
  // Otherwise use original consumer report logic
  const diameter = extractHairDiameter(analysis);
  
  return {
    follicularDensity: extractFollicularDensity(analysis),
    miniaturizationPercent: extractMiniaturization(analysis),
    terminalVellusRatio: extractTerminalVellusRatio(analysis),
    hairDiameterRoot: diameter.root,
    hairDiameterTip: diameter.tip,
    growthPhasePercent: extractGrowthPhase(analysis),
    regionalScores: extractRegionalScores(analysis)
  };
}

/**
 * Extract regional metrics for individual region analysis
 */
export function extractRegionalMetrics(regionAnalysis: any) {
  if (!regionAnalysis) return null;
  
  return {
    healthScore: regionAnalysis?.region_health_score || 
                regionAnalysis?.health_score || 
                null,
    follicularDensity: regionAnalysis?.follicular_health?.visible_follicles_per_cm2 ||
                      regionAnalysis?.hair_density?.follicles_per_cm2 ||
                      regionAnalysis?.trichoscopic_findings?.follicular_density ||
                      null,
    miniaturization: regionAnalysis?.follicular_health?.miniaturized_hairs_count ||
                    regionAnalysis?.trichoscopic_findings?.miniaturization_percentage ||
                    null,
    dandruffPresent: regionAnalysis?.scalp_health?.dandruff_flakes_present || false,
    inflammationSigns: regionAnalysis?.infection_signs?.scalp_infection_signs || false,
  };
}
