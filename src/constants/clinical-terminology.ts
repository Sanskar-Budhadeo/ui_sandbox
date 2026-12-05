/**
 * Clinical Terminology Constants
 * 
 * Standardized medical scales, scoring systems, and clinical terminology
 * used across all analysis reports (Facial, Hair, Skin).
 */

// ===== SEVERITY SCALES =====

export const SEVERITY_SCALES = {
  // Global Acne Grading System (GAGS)
  GAGS: { 
    mild: { range: '1-18', label: 'Mild', color: 'scoring-good' },
    moderate: { range: '19-30', label: 'Moderate', color: 'scoring-average' },
    severe: { range: '31-38', label: 'Severe', color: 'scoring-poor' },
    verySevere: { range: '39+', label: 'Very Severe', color: 'scoring-critical' }
  },
  
  // Investigator Global Assessment (IGA)
  IGA: { 
    0: { label: 'Clear', description: 'No inflammatory or non-inflammatory lesions', color: 'scoring-excellent' },
    1: { label: 'Almost Clear', description: 'Rare non-inflammatory lesions with no more than 1 small inflammatory lesion', color: 'scoring-excellent' },
    2: { label: 'Mild', description: 'Some non-inflammatory lesions with no more than a few inflammatory lesions', color: 'scoring-good' },
    3: { label: 'Moderate', description: 'Many non-inflammatory lesions with some inflammatory lesions', color: 'scoring-average' },
    4: { label: 'Severe', description: 'Extensive non-inflammatory and inflammatory lesions', color: 'scoring-poor' }
  },
  
  // Severity of Alopecia Tool (SALT)
  SALT: { 
    S0: { percentage: '0%', label: 'No Hair Loss', color: 'scoring-excellent' },
    S1: { percentage: '1-24%', label: 'Minimal', color: 'scoring-good' },
    S2: { percentage: '25-49%', label: 'Patchy', color: 'scoring-average' },
    S3: { percentage: '50-74%', label: 'Moderate', color: 'scoring-poor' },
    S4: { percentage: '75-99%', label: 'Extensive', color: 'scoring-critical' },
    S5: { percentage: '100%', label: 'Complete', color: 'scoring-critical' }
  },
  
  // Norwood-Hamilton Scale (Male Pattern Baldness)
  NORWOOD_HAMILTON: {
    1: { label: 'Type I', description: 'Minimal or no recession of the hairline' },
    2: { label: 'Type II', description: 'Slight recession of the hairline at the temples' },
    3: { label: 'Type III', description: 'Deep symmetrical recession at the temples' },
    '3V': { label: 'Type III Vertex', description: 'Primarily vertex hair loss with slight frontal recession' },
    4: { label: 'Type IV', description: 'Further frontal hair loss and vertex enlargement' },
    5: { label: 'Type V', description: 'Larger area of hair loss at the vertex and frontal areas' },
    6: { label: 'Type VI', description: 'Bridge of hair separating frontal and vertex areas is lost' },
    7: { label: 'Type VII', description: 'Only a narrow horseshoe of hair remains' }
  },
  
  // Ludwig Scale (Female Pattern Hair Loss)
  LUDWIG: {
    1: { label: 'Grade I', description: 'Minimal thinning at the crown' },
    2: { label: 'Grade II', description: 'Moderate widening of the part line' },
    3: { label: 'Grade III', description: 'Extensive thinning with visible scalp' }
  }
} as const;

// ===== LESION TYPES =====

export const LESION_TYPES = {
  nonInflammatory: {
    openComedone: { label: 'Open Comedone', alias: 'Blackhead' },
    closedComedone: { label: 'Closed Comedone', alias: 'Whitehead' }
  },
  inflammatory: {
    papule: { label: 'Papule', description: 'Small raised bump (<5mm)' },
    pustule: { label: 'Pustule', description: 'Pus-filled lesion' },
    nodule: { label: 'Nodule', description: 'Large, solid, painful bump (>5mm)' },
    cyst: { label: 'Cyst', description: 'Deep, pus-filled lesion' }
  },
  pigmented: {
    macule: { label: 'Macule', description: 'Flat, discolored spot' },
    patch: { label: 'Patch', description: 'Large macule (>1cm)' },
    PIH: { label: 'Post-Inflammatory Hyperpigmentation', alias: 'PIH' }
  }
} as const;

// ===== MINIATURIZATION GRADING =====

export const MINIATURIZATION_GRADES = {
  healthy: { range: '0-15%', label: 'Healthy', color: 'scoring-excellent', description: 'Normal terminal hair ratio' },
  early: { range: '16-30%', label: 'Early Miniaturization', color: 'scoring-good', description: 'Beginning follicular miniaturization' },
  moderate: { range: '31-50%', label: 'Moderate', color: 'scoring-average', description: 'Significant miniaturization requiring intervention' },
  severe: { range: '51-75%', label: 'Severe', color: 'scoring-poor', description: 'Advanced miniaturization' },
  critical: { range: '76-100%', label: 'Critical', color: 'scoring-critical', description: 'Near-complete miniaturization' }
} as const;

// ===== DONOR AREA ASSESSMENT =====

export const DONOR_EXTRACTABILITY = {
  excellent: { score: '9-10', label: 'Excellent', graftsPerCm2: '80-100+', color: 'scoring-excellent' },
  good: { score: '7-8', label: 'Good', graftsPerCm2: '60-79', color: 'scoring-good' },
  moderate: { score: '5-6', label: 'Moderate', graftsPerCm2: '40-59', color: 'scoring-average' },
  limited: { score: '3-4', label: 'Limited', graftsPerCm2: '20-39', color: 'scoring-poor' },
  poor: { score: '1-2', label: 'Poor', graftsPerCm2: '<20', color: 'scoring-critical' }
} as const;

// ===== BIOPSY RECOMMENDATION CRITERIA =====

export const BIOPSY_CRITERIA = {
  triggers: [
    { id: 'abcde_score', label: 'ABCDE Score ≥3/5', weight: 3 },
    { id: 'blue_white_veil', label: 'Blue-White Veil Present', weight: 3 },
    { id: 'asymmetric_network', label: 'Asymmetric Pigment Network', weight: 2 },
    { id: 'low_confidence', label: 'AI Confidence <70% for Benign', weight: 2 },
    { id: 'melanoma_history', label: 'Patient History of Melanoma', weight: 3 },
    { id: 'rapid_change', label: 'Rapid Change in Size/Color', weight: 2 },
    { id: 'irregular_borders', label: 'Irregular or Notched Borders', weight: 1 }
  ],
  urgency: {
    urgent: { minScore: 5, label: 'Urgent', timeframe: 'Within 1-2 weeks', color: 'scoring-critical' },
    priority: { minScore: 3, label: 'Priority', timeframe: 'Within 2-4 weeks', color: 'scoring-poor' },
    routine: { minScore: 1, label: 'Routine', timeframe: 'Within 4-6 weeks', color: 'scoring-average' }
  },
  types: {
    excisional: { label: 'Excisional Biopsy', indication: 'Suspected melanoma, complete removal needed' },
    punch: { label: 'Punch Biopsy', indication: 'Deep lesions, inflammatory conditions' },
    shave: { label: 'Shave Biopsy', indication: 'Superficial lesions, low suspicion' }
  }
} as const;

// ===== DERMOSCOPY PATTERNS =====

export const DERMOSCOPY_PATTERNS = {
  global: {
    reticular: { label: 'Reticular', benign: true, description: 'Pigment network pattern' },
    globular: { label: 'Globular', benign: true, description: 'Round structures throughout' },
    homogeneous: { label: 'Homogeneous', benign: true, description: 'Uniform color/structure' },
    starburst: { label: 'Starburst', benign: false, description: 'Radial streaks, concerning if asymmetric' },
    multicomponent: { label: 'Multicomponent', benign: false, description: 'Multiple patterns, higher suspicion' },
    nonSpecific: { label: 'Non-specific', benign: null, description: 'No clear pattern' }
  },
  structures: {
    pigmentNetwork: { label: 'Pigment Network', significance: 'Melanocytic lesion marker' },
    dotsGlobules: { label: 'Dots & Globules', significance: 'Nevi component' },
    streaks: { label: 'Streaks/Radial Streaming', significance: 'Concerning if asymmetric' },
    blueWhiteVeil: { label: 'Blue-White Veil', significance: 'High melanoma suspicion' },
    vascularStructures: { label: 'Vascular Structures', significance: 'Various implications by pattern' },
    regressionStructures: { label: 'Regression Structures', significance: 'May indicate melanoma' }
  }
} as const;

// ===== TRIAGE LEVELS =====

export const TRIAGE_LEVELS = {
  immediate: { 
    label: 'Immediate', 
    timeframe: 'Same-day evaluation', 
    color: 'scoring-critical',
    icon: 'AlertTriangle'
  },
  urgent: { 
    label: 'Urgent', 
    timeframe: '1-2 weeks', 
    color: 'scoring-poor',
    icon: 'AlertCircle'
  },
  priority: { 
    label: 'Priority', 
    timeframe: '2-4 weeks', 
    color: 'scoring-average',
    icon: 'Clock'
  },
  routine: { 
    label: 'Routine', 
    timeframe: '4-6 weeks', 
    color: 'scoring-good',
    icon: 'Calendar'
  },
  monitor: { 
    label: 'Monitor Only', 
    timeframe: 'Follow-up as scheduled', 
    color: 'scoring-excellent',
    icon: 'Eye'
  }
} as const;

// ===== HELPER FUNCTIONS =====

/**
 * Get severity color class based on percentage score
 */
export const getSeverityColor = (score: number): string => {
  if (score >= 85) return 'scoring-excellent';
  if (score >= 70) return 'scoring-good';
  if (score >= 50) return 'scoring-average';
  if (score >= 30) return 'scoring-poor';
  return 'scoring-critical';
};

/**
 * Get miniaturization grade from percentage
 */
export const getMiniaturizationGrade = (percentage: number) => {
  if (percentage <= 15) return MINIATURIZATION_GRADES.healthy;
  if (percentage <= 30) return MINIATURIZATION_GRADES.early;
  if (percentage <= 50) return MINIATURIZATION_GRADES.moderate;
  if (percentage <= 75) return MINIATURIZATION_GRADES.severe;
  return MINIATURIZATION_GRADES.critical;
};

/**
 * Calculate biopsy recommendation from criteria
 */
export const calculateBiopsyRecommendation = (triggeredCriteria: string[]) => {
  let totalScore = 0;
  const triggeredDetails: Array<{ id: string; label: string; weight: number }> = [];
  
  triggeredCriteria.forEach(criteriaId => {
    const criterion = BIOPSY_CRITERIA.triggers.find(t => t.id === criteriaId);
    if (criterion) {
      totalScore += criterion.weight;
      triggeredDetails.push({ id: criterion.id, label: criterion.label, weight: criterion.weight });
    }
  });
  
  let urgency: keyof typeof BIOPSY_CRITERIA.urgency = 'routine';
  if (totalScore >= BIOPSY_CRITERIA.urgency.urgent.minScore) urgency = 'urgent';
  else if (totalScore >= BIOPSY_CRITERIA.urgency.priority.minScore) urgency = 'priority';
  
  return {
    recommended: totalScore >= 1,
    urgency,
    urgencyDetails: BIOPSY_CRITERIA.urgency[urgency],
    totalScore,
    triggeredCriteria: triggeredDetails
  };
};

/**
 * Get SALT score from hair loss percentage
 */
export const getSaltScore = (percentage: number): keyof typeof SEVERITY_SCALES.SALT => {
  if (percentage === 0) return 'S0';
  if (percentage <= 24) return 'S1';
  if (percentage <= 49) return 'S2';
  if (percentage <= 74) return 'S3';
  if (percentage <= 99) return 'S4';
  return 'S5';
};

/**
 * Get IGA score from lesion data
 */
export const getIgaScore = (totalLesions: number, inflammatoryLesions: number): number => {
  if (totalLesions === 0) return 0;
  if (totalLesions <= 5 && inflammatoryLesions <= 1) return 1;
  if (totalLesions <= 20 && inflammatoryLesions <= 5) return 2;
  if (totalLesions <= 50 && inflammatoryLesions <= 15) return 3;
  return 4;
};
