export interface GrowthCycleDataPoint {
  month: string;
  value: number;
}

export interface CurlPatternDistribution {
  type: string;
  percentage: number;
}

export interface ScalpHealthMetric {
  metric: string;
  value: number;
  fullMark: number;
}

export interface ChemicalComponent {
  component: string;
  percentage: number;
}

export interface EnvironmentalImpact {
  factor: string;
  impact: number;
}

export interface ScalpZone {
  severity: number;
  concerns: string[];
}

export interface ScalpZoneMap {
  frontal?: ScalpZone;
  temporal?: ScalpZone;
  parietal?: ScalpZone;
  occipital?: ScalpZone;
  priority_zones?: string[];
}

export interface TreatmentTimelineEvent {
  week: number;
  action: string;
  expected_outcome: string;
  focus: 'hydration' | 'strength' | 'growth' | 'scalp_health';
}

export interface IngredientExplanation {
  ingredient: string;
  function: string;
  benefit: string;
}

export interface LifestyleRecommendation {
  category: 'Diet' | 'Stress Management' | 'Styling Habits' | 'Environmental Protection';
  recommendation: string;
  reason: string;
}

export interface DandruffAnalysis {
  type: 'seborrheic_dermatitis' | 'dry_scalp' | 'psoriasis_related' | 'contact_dermatitis' | 'fungal' | 'seasonal' | 'none';
  severity: 'mild' | 'moderate' | 'severe' | 'critical';
  flake_characteristics: {
    size: 'small' | 'medium' | 'large';
    color: 'white' | 'yellow' | 'silver' | 'mixed';
    texture: 'powdery' | 'oily' | 'thick' | 'scaly';
    distribution_pattern: string;
  };
  affected_zones: {
    frontal: number; // 0-100% coverage
    temporal: number;
    crown: number;
    occipital: number;
    overall_coverage: number;
  };
  symptoms: {
    itching_level: number; // 0-10 scale
    redness_present: boolean;
    inflammation_markers: boolean;
    scalp_irritation: boolean;
    odor_detected: boolean;
  };
  triggers: string[];
  treatment_recommendations: string[];
  prevention_strategies: string[];
}

export interface ScalpHealthMetrics {
  oil_production_balance: number; // 0-100
  inflammation_markers: number; // 0-100
  barrier_function: number; // 0-100
  microbial_balance: number; // 0-100
  ph_balance: number; // 0-100
  circulation_health: number; // 0-100
  overall_scalp_score: number; // 0-100
}

export interface HairAnalysis {
  id: string;
  user_id: string;
  overall_health_score: number;
  breakage_rate?: number;
  follicle_density?: number;
  hair_diameter: {
    average: number;
    variation: number;
  };
  growth_rate?: number;
  created_at: string;
  updated_at: string;
  hydration_score?: number;
  shaft_integrity?: number;
  medulla_score?: number;
  cuticle_layer_health?: number;
  surface_texture?: number;
  regional_density: {
    crown?: string | number;
    sides?: string | number;
    back?: string | number;
    vertex?: string | number;
    hairline?: string | number;
    left_temple?: string | number;
    right_temple?: string | number;
    [key: string]: string | number | undefined;
  };
  growth_phase_distribution: {
    anagen: string;
    catagen: string;
    telogen: string;
  };
  hair_growth_cycle?: any;
  surface_analysis: {
    cuticle_health: string;
    texture: string;
    shine: string;
  };
  premium_insights?: any;
  is_active: boolean;
  scan_id?: string;
  hair_type?: string;
  health_status?: string;
  porosity?: string;
  density?: string;
  elasticity?: string;
  scalp_condition?: string;
  hair_length?: string;
  chemical_treatment?: string;
  protection_level?: string | number;
  strand_thickness?: string;
  growth_phase?: string;
  damage_level?: string;
  surface_quality?: string | number;
  curl_pattern?: string;
  microscopic_analysis?: string;
  recommended_treatments?: string[];
  care_tips?: string[];
  microscopic_images?: string[];
  
  // Chart data fields
  growth_cycle_data?: GrowthCycleDataPoint[];
  curl_pattern_distribution?: CurlPatternDistribution[];
  scalp_health_metrics?: ScalpHealthMetric[];
  chemical_composition?: ChemicalComponent[];
  environmental_impact_assessment?: EnvironmentalImpact[];
  
  // Added evidenceBased property
  evidenceBased?: boolean;
  
  // Additional fields for detailed parameters
  hair_diameter_root?: string;
  hair_diameter_tip?: string;
  follicle_density_value?: string | number;
  growth_phase_percentage?: string | number;
  damage_analysis?: string;

  // Salon procedures field
  salon_procedures?: string[];

  // New fields from enhancement plan
  scalp_zone_map?: ScalpZoneMap;
  treatment_timeline?: TreatmentTimelineEvent[];
  ingredient_explanations?: IngredientExplanation[];
  lifestyle_recommendations?: LifestyleRecommendation[];
  
  // Enhanced dandruff and scalp analysis
  dandruff_analysis?: DandruffAnalysis;
  enhanced_scalp_metrics?: ScalpHealthMetrics;
  seasonal_patterns?: {
    current_season_impact: number;
    seasonal_recommendations: string[];
    year_round_concerns: string[];
  };

  // User-friendly explanations and rationales
  score_explanations?: {
    overall_health_explanation: string;
    porosity_explanation: string;
    elasticity_explanation: string;
    damage_explanation: string;
    scalp_explanation: string;
    hydration_explanation: string;
    strength_explanation: string;
  };
  
  section_rationales?: {
    assessment_reasoning: string;
    key_findings: string[];
    improvement_areas: string[];
    positive_aspects: string[];
  };
  
  actionable_insights?: {
    immediate_actions: string[];
    long_term_goals: string[];
    professional_recommendations: string[];
    lifestyle_adjustments: string[];
  };
}
