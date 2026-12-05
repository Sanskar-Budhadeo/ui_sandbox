export interface DatabaseRegionAnalysis {
  // Core health score - required
  region_health_score: number;
  
  // Hair density metrics - all optional with fallbacks
  hair_density?: {
    follicles_per_cm2?: number;
    density_status?: string;
    density_score?: number;
  };
  
  // Hair thickness measurements - optional
  hair_thickness?: {
    average_thickness_microns?: number;
    thickness_uniformity?: string;
  };
  
  // Scalp health assessment - required but properties optional
  scalp_health: {
    hydration_score: number;
    scalp_condition: string;
    dandruff_flakes_present: boolean;
    redness_or_scaling: boolean;
  };
  
  // Follicular health metrics - all optional
  follicular_health?: {
    visible_follicles_per_cm2?: number;
    miniaturized_hairs_count?: number;
    blocked_follicles?: number;
    empty_follicle_count?: number;
    follicle_inflammation_detected?: boolean;
    dormant_follicles_visible?: boolean;
  };
  
  // Hair shedding analysis - optional with fallbacks
  hair_shedding?: {
    visible_shedding_hairs?: number;
    early_signs_of_alopecia?: string;
  };
  
  // Growth cycle analysis - optional
  growth_cycle?: {
    anagen_to_telogen_ratio?: number;
    growth_phase_distribution?: string;
  };
  
  // Oil and sebum levels - required
  oil_sebum: {
    sebum_level_score: number;
    shine_detected: boolean;
  };
  
  // Scalp sensitivity - required
  scalp_sensitivity: {
    scalp_sensitivity_score: number;
    painful_zones_on_touch: string[];
  };
  
  // Vascularity assessment - required
  vascularity: {
    capillary_visibility: string;
    vascular_issues_suspected: boolean;
  };
  
  // Hair breakage indicators - required
  hair_breakage: {
    hair_breakage_signs: boolean;
    split_ends_ratio: number;
  };
  
  // Infection signs - required
  infection_signs: {
    fungal_pattern_detected: boolean;
    scalp_infection_signs: boolean;
    seborrheic_dermatitis_risk: string;
  };
  
  // Zone mapping - required
  zone_map: {
    thinning_zones: string[];
    blocked_follicles_zones: string[];
    dandruff_zones: string[];
    painful_zones_on_touch: string[];
  };
  
  // Summary and recommendations - required
  summary: string;
  recommended_actions: string[];
  
  // Optional fields for specific regions
  hairline?: {
    hairline_shape?: string;
    recession_score?: number;
  };
  crown_thinning?: {
    thinning_level?: string;
    whorl_pattern?: string;
  };
  
  // Enhanced AI analysis fields (matching Gemini output)
  health_score?: number;
  concerns?: string[];
  care_instructions?: string;
  density?: number;
  miniaturization?: number;
  scalp_condition?: string;
  hair_shaft_quality?: number;
  
  // Macro-specific fields
  hair_shaft_findings?: string[];
  scalp_findings?: string[];
  follicular_units?: string;
  texture_analysis?: string;
  damage_indicators?: string[];
}

export interface DatabaseOverallAnalysis {
  primary_diagnosis: {
    name: string;
    diagnostic_confidence_percent: number;
    severity_level: string;
    rationale: string;
    norwood_hamilton_stage?: string;
    region_most_affected?: string;
  };
  differential_diagnoses: Array<{
    name: string;
    confidence_percent: number;
    rationale: string;
    distinguishing_features?: string;
    additional_tests_needed?: string[];
  }>;
  primary_concerns: string[];
  treatment_priority: string;
  recommended_follow_up: string;
  overall_health_score?: number;
  professional_consultation_needed?: boolean;
}

export interface DatabaseComprehensiveHairAnalysis {
  id: string;
  patient_id: string;
  doctor_id?: string;
  session_id?: string;
  frontal_analysis: DatabaseRegionAnalysis;
  crown_analysis: DatabaseRegionAnalysis;
  left_side_analysis: DatabaseRegionAnalysis;
  right_side_analysis: DatabaseRegionAnalysis;
  back_analysis: DatabaseRegionAnalysis;
  macro_analysis: DatabaseRegionAnalysis;
  overall_analysis: DatabaseOverallAnalysis;
  overall_health_score: number;
  frontal_image_url?: string;
  crown_image_url?: string;
  left_side_image_url?: string;
  right_side_image_url?: string;
  back_image_url?: string;
  macro_image_url?: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}