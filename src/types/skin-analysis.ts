
export interface SunDamageSign {
  description: string;
  severity: number;
}

export interface SkinConcern {
  concern: string;
  severity: number;
}

export interface CareRecommendation {
  recommendation: string;
  priority: number;
}

export interface SkinMoisture {
  forehead: string;
  cheeks: string;
  chin: string;
  overall: string;
}

export interface SkinTexture {
  smoothness: string;
  roughness: string;
  firmness: string;
}

export interface SkinTone {
  base: string;
  undertone: string;
  evenness: string;
}

export interface PoreAnalysis {
  size: string;
  distribution: string;
  congestion: string;
}

export interface AgingFactor {
  factor: string;
  impact: number;
  type: string;
}

export interface WrinkleMap {
  forehead: number;
  eye_area: number;
  nasolabial_folds: number;
  mouth_area: number;
  neck: number;
}

export interface FirmnessMap {
  forehead: number;
  cheeks: number;
  jawline: number;
  neck: number;
}

export interface AntiAgingAnalysis {
  collagen_score: number;
  wrinkle_map: WrinkleMap;
  firmness_map: FirmnessMap;
  biological_age: number;
  aging_factors: AgingFactor[] | string[];
}

export interface EnvironmentalImpact {
  uv_sensitivity: number;
  pollution_sensitivity: number;
  climate_recommendations: string[];
  damage_markers: string[];
  barrier_function: number;
}

export interface IngredientExplanation {
  ingredient: string;
  mechanism: string;
  timeline: string;
  efficacy: number;
  interactions: string[];
  application_time: string;
}

export interface LifestyleRecommendations {
  diet: string[];
  exercise: string[];
  stress_management: string[];
  sleep: string[];
  hydration: string[];
}

export interface ZoneAnalysis {
  concerns: string[];
  severity: number;
  treatments: string[];
}

export interface EyeAreaAnalysis {
  concerns: string[];
  severity: number;
  treatments: string[];
}

export interface FacialZoneMap {
  t_zone: ZoneAnalysis;
  u_zone: ZoneAnalysis;
  cheeks: ZoneAnalysis;
  jawline: ZoneAnalysis;
  neck: ZoneAnalysis;
  periocular_area: EyeAreaAnalysis;
  priority_zones: string[];
}

export interface TimelineGoal {
  goal: string;
  expected_improvement: number;
  focus_area: string;
}

// Updated to match actual database structure - fixed field name
export interface TreatmentTimeline {
  short_term: TimelineGoal[];
  medium_term: TimelineGoal[];
  long_term: TimelineGoal[];
  maintenance: string[];
  first_results: number; // This matches the database field name
}

export interface SkinScore {
  score: number; // 0-99 scale
  rationale: string;
  confidence: number; // 0-100
  zone_analysis?: Record<string, number>;
}

export interface ComprehensiveSkinScores {
  spots: SkinScore;
  wrinkles: SkinScore;
  acne: SkinScore;
  eyebags: SkinScore;
  redness: SkinScore;
  pores: SkinScore;
  droopy_upper_eyelid: SkinScore;
  droopy_lower_eyelid: SkinScore;
  moisture: SkinScore;
  firmness: SkinScore;
  radiance: SkinScore;
  oiliness: SkinScore;
  dark_circles: SkinScore;
  tear_trough: SkinScore;
  texture: SkinScore;
}

export interface DisplayScores {
  overall_health_score?: string;
  hydration_level?: string;
  elasticity_score?: string;
  pigmentation_score?: string;
  collagen_score?: string;
  biological_age?: string;
  uv_sensitivity?: string;
  pollution_sensitivity?: string;
  barrier_function?: string;
}

export interface SkinAnalysis {
  id: string;
  user_id: string;
  overall_health_score: number;
  skin_type: string;
  hydration_level: number;
  elasticity_score: number;
  skin_tone: SkinTone;
  skin_texture: SkinTexture;
  wrinkle_analysis: string;
  pigmentation_score: number;
  pore_analysis: PoreAnalysis;
  sensitivity_level: string;
  barrier_strength: string;
  moisture_levels: SkinMoisture;
  sebum_production: string;
  sun_damage_signs: SunDamageSign[];
  age_spots: string;
  redness_level: string;
  acne_assessment: string;
  skin_concerns: SkinConcern[];
  recommended_ingredients: string[];
  care_recommendations: CareRecommendation[];
  created_at: string;
  updated_at: string;
  is_active: boolean;
  // Enhanced comprehensive scoring system
  comprehensive_scores?: ComprehensiveSkinScores;
  // Existing enhanced fields
  anti_aging_analysis?: AntiAgingAnalysis;
  environmental_impact?: EnvironmentalImpact;
  ingredient_explanations?: IngredientExplanation[];
  lifestyle_recommendations?: LifestyleRecommendations;
  facial_zone_map?: FacialZoneMap;
  treatment_timeline?: TreatmentTimeline;
  display_scores?: DisplayScores;
}
