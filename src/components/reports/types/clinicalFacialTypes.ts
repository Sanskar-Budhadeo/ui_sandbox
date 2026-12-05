// Types for Clinical Facial Report JSON structure provided by AI

export interface ScoreItem {
  score: number; // 0-10
  assessment: string;
  confidence?: string; // Low/Moderate/High
}

export interface ScoreItemWithLocation extends ScoreItem {
  location?: string;
  pattern?: string;
}

export interface AnalysisCategory {
  [key: string]: ScoreItem;
}

export interface RegionalAnalysisRegion {
  overall_score: number; // 0-10
  key_findings: string[];
  treatment_focus: string;
  lesion_mapping?: string;
}

export interface TreatmentPriority {
  items: string[];
  cost_range: string; // e.g., "$100-$300"
  timeline: string; // e.g., "2-4 weeks"
}

// Comprehensive Dermatological Conditions Screening Types
export interface DermatologicalConditionsScreening {
  inflammatory_dermatoses?: {
    eczema_atopic?: ScoreItemWithLocation;
    contact_dermatitis?: ScoreItemWithLocation;
    perioral_dermatitis?: ScoreItem;
  };
  autoimmune_indicators?: {
    lupus_butterfly_rash?: {
      present: boolean;
      confidence: string;
      urgency: 'routine' | 'priority' | 'urgent';
      assessment: string;
    };
    dermatomyositis_signs?: {
      present: boolean;
      heliotrope_rash: boolean;
      assessment: string;
    };
    psoriasis_facial?: {
      score: number;
      locations: string[];
      assessment: string;
    };
  };
  infectious_conditions?: {
    fungal_tinea_faciei?: {
      score: number;
      pattern: string;
      assessment: string;
    };
    viral_herpes_indicators?: {
      present: boolean;
      stage: 'prodrome' | 'vesicular' | 'crusting' | 'healed';
      assessment: string;
    };
    bacterial_impetigo?: ScoreItem;
    folliculitis?: {
      score: number;
      distribution: string;
      assessment: string;
    };
  };
  pigmentary_disorders?: {
    vitiligo?: {
      present: boolean;
      pattern: 'focal' | 'segmental' | 'generalized' | null;
      area_affected: string;
      assessment: string;
    };
    nevus_of_ota?: {
      present: boolean;
      assessment: string;
    };
    pih_mapping?: {
      score: number;
      locations: string[];
      likely_cause: string;
    };
  };
  sebaceous_abnormalities?: {
    rhinophyma?: {
      score: number;
      stage: 'early' | 'moderate' | 'advanced' | null;
      assessment: string;
    };
    sebaceous_hyperplasia?: {
      count: number | null;
      locations: string[];
      assessment: string;
    };
    milia?: {
      count: number | null;
      locations: string[];
      extraction_suitable: boolean;
    };
  };
  papulosquamous_conditions?: {
    psoriasis_plaques?: {
      score: number;
      scalp_extension: boolean;
      assessment: string;
    };
    lichen_planus?: {
      score: number;
      oral_involvement_suspected: boolean;
      assessment: string;
    };
  };
  growths_and_lesions?: {
    seborrheic_keratosis?: {
      count: number | null;
      concerning_features: boolean;
      assessment: string;
    };
    skin_tags?: {
      count: number | null;
      metabolic_correlation: string;
    };
    xanthelasma?: {
      present: boolean;
      lipid_workup_recommended: boolean;
      assessment: string;
    };
    nevi_assessment?: {
      count: number | null;
      concerning_moles: Array<{
        location: string;
        abcde_score: number;
        recommendation: string;
      }>;
      dermoscopy_recommended: boolean;
    };
  };
  hormonal_manifestations?: {
    hirsutism_facial?: {
      score: number;
      pattern: string;
      pcos_correlation: string;
    };
    melasma_hormonal_pattern?: {
      pattern: 'centrofacial' | 'malar' | 'mandibular' | null;
      hormonal_evaluation: boolean;
    };
    acne_hormonal_pattern?: {
      present: boolean;
      distribution: 'jawline' | 'chin' | 'lower_face' | 'mixed';
      assessment: string;
    };
  };
  structural_abnormalities?: {
    epidermal_cysts?: {
      count: number | null;
      locations: string[];
      infected: boolean;
    };
    lipomas?: {
      suspected_count: number | null;
      assessment: string;
    };
  };
  indian_skin_specific?: {
    lichen_planus_pigmentosus?: ScoreItem;
    periorbital_melanosis?: {
      score: number;
      type: 'constitutional' | 'post-inflammatory' | 'vascular' | null;
      assessment: string;
    };
    facial_melanosis?: {
      score: number;
      pattern: string;
      assessment: string;
    };
  };
  referral_triggers?: {
    urgent_referrals: string[];
    metabolic_screening_flags: string[];
    dermoscopy_recommended: boolean;
    biopsy_consideration: boolean;
  };
}

export interface ClinicalFacialAnalysisJSON {
  report_metadata: {
    patient_id: string;
    analysis_date: string; // YYYY-MM-DD
    image_quality: number; // 0-10
    confidence_percentage: number; // 0-100
    chronological_age?: number; // Patient's actual age in years
    biological_skin_age?: number; // AI-calculated skin age
  };
  executive_summary: {
    overall_score: number; // 0-100
    assessment_level: string;
    primary_concerns: string[];
    treatment_priority: 'Low' | 'Moderate' | 'High' | 'Urgent' | string;
    prognosis: string;
    gags_score?: number; // Global Acne Grading System (0-44)
    iga_score?: number; // Investigator Global Assessment (0-4)
    clinical_severity?: 'Clear' | 'Almost Clear' | 'Mild' | 'Moderate' | 'Severe' | 'Very Severe';
  };
  biological_age_assessment?: {
    chronological_age: number;
    biological_skin_age: number;
    age_difference: number; // positive = aged faster, negative = aged slower
    aging_drivers: string[];
    photoaging_score?: number; // 0-100
    elasticity_decline_score?: number; // 0-100
    volume_loss_score?: number; // 0-100
    clinical_implications: string;
  };
  differential_diagnosis?: {
    primary: {
      condition: string;
      confidence: number; // 0-100
      criteria_met: string[];
      criteria_not_met: string[];
      recommended_tests?: string[];
    };
    secondary?: {
      condition: string;
      confidence: number;
      criteria_met: string[];
    };
    alternative?: {
      condition: string;
      confidence: number;
      criteria_met: string[];
    };
  };
  red_flag_indicators?: {
    urgent_alerts: Array<{
      severity: 'critical' | 'urgent' | 'moderate';
      finding: string;
      action_required: string;
      timeframe: string;
    }>;
    malignancy_risk?: {
      score: number; // 0-100
      suspicious_lesions: string[];
      abcde_criteria?: string[];
    };
    infection_risk?: {
      score: number; // 0-100
      indicators: string[];
    };
    contraindications?: string[];
  };
  comprehensive_scoring: {
    // Enhanced V3 Clinical Fields
    texture_surface?: {
      smoothness?: ScoreItem;
      pore_visibility?: ScoreItem;
      fine_lines_wrinkles?: ScoreItem;
      scarring_irregularities?: ScoreItem;
    };
    pigmentation?: {
      hyperpigmentation?: ScoreItem;
      hypopigmentation?: ScoreItem;
      uneven_tone?: ScoreItem;
      freckles?: ScoreItem;
      melasma?: ScoreItem;
    };
    acne_classification?: {
      blackheads?: ScoreItem;
      whiteheads?: ScoreItem;
      papules?: ScoreItem;
      pustules?: ScoreItem;
      nodules_cysts?: ScoreItem;
      scarring_risk?: ScoreItem;
    };
    sebum_inflammation?: {
      oil_shine?: ScoreItem;
      redness_erythema?: ScoreItem;
    };
    aging_elasticity?: {
      dynamic_wrinkles?: ScoreItem;
      static_wrinkles?: ScoreItem;
      sagging_volume_loss?: ScoreItem;
      elasticity_firmness?: ScoreItem;
      photoaging_spots?: ScoreItem;
    };
    hydration_barrier?: {
      hydration_level?: ScoreItem;
      barrier_integrity?: ScoreItem;
    };
    environmental_damage?: {
      uv_damage?: ScoreItem;
      sunspots?: ScoreItem;
      cumulative_photodamage?: ScoreItem;
      blue_light_digital_aging?: ScoreItem;
    };
    conditions_screening?: {
      rosacea_indicators?: ScoreItem;
      seborrheic_dermatitis?: ScoreItem;
      suspicious_lesions?: ScoreItem;
      vascular_findings?: ScoreItem;
    };
    dermatological_conditions_screening?: DermatologicalConditionsScreening;
    scar_typing?: {
      icepick?: ScoreItem;
      boxcar?: ScoreItem;
      rolling?: ScoreItem;
      hypertrophic?: ScoreItem;
    };
    skin_type_classification?: {
      fitzpatrick_type?: { type: string; assessment: string; confidence?: string };
      skin_character?: { type: string; assessment: string; confidence?: string };
    };
    // Legacy support
    texture_analysis?: AnalysisCategory;
    pigmentation_assessment?: AnalysisCategory;
    barrier_function?: AnalysisCategory;
    acne_assessment?: AnalysisCategory;
    aging_indicators?: AnalysisCategory;
    environmental_damage_legacy?: AnalysisCategory;
    hormonal_indicators?: AnalysisCategory;
    microbiome_health?: AnalysisCategory;
    genetic_markers?: AnalysisCategory;
    behavioral_impact?: AnalysisCategory;
    conditions_screening_legacy?: AnalysisCategory;
    lifestyle_impact?: AnalysisCategory;
  };
  regional_analysis: {
    forehead: RegionalAnalysisRegion;
    right_cheek: RegionalAnalysisRegion;
    left_cheek: RegionalAnalysisRegion;
    chin_region: RegionalAnalysisRegion;
    nose_profile: RegionalAnalysisRegion;
    periocular: RegionalAnalysisRegion;
  };
  // Enhanced V3 Clinical Fields
  risk_profiling?: {
    pih_risk?: { score: number; assessment: string };
    keloid_risk?: { score: number; assessment: string };
    photosensitivity_risk?: { score: number; assessment: string };
    procedural_suitability?: {
      chemical_peels?: { score: number; contraindications: string[]; assessment: string };
      microneedling?: { score: number; contraindications: string[]; assessment: string };
      laser_therapies?: { score: number; contraindications: string[]; assessment: string };
      comedone_extraction?: { score: number; contraindications: string[]; assessment: string };
      isotretinoin?: { score: number; contraindications: string[]; assessment: string };
    };
  };
  ai_confidence_indicators?: {
    overall_confidence?: string;
    image_quality_limitations?: string;
    section_confidence?: {
      texture_analysis?: string;
      pigmentation_assessment?: string;
      acne_classification?: string;
      aging_assessment?: string;
      conditions_screening?: string;
    };
  };
  follow_up_plan?: {
    immediate_followup?: {
      needed: boolean;
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    short_term_followup?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    medium_term_followup?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
    long_term_maintenance?: {
      timing: string;
      clinical_focus: string;
      escalation_triggers: string[];
    };
  };
  comparative_progress_tracker?: {
    metrics_to_track?: {
      acne_count_type?: string;
      pigmentation_index?: string;
      hydration_level?: string;
      elasticity_score?: string;
      scar_severity?: string;
    };
  };
  treatment_recommendations: {
    // Enhanced V3 fields
    immediate_management?: {
      items: string[];
      timeline: string;
    };
    short_term?: {
      items: string[];
      timeline: string;
    };
    medium_term?: {
      items: string[];
      timeline: string;
    };
    long_term_maintenance?: {
      items: string[];
      timeline: string;
    };
    procedural_options?: string[];
    referral_triggers?: string[];
    // Legacy support
    high_priority?: TreatmentPriority;
    medium_priority?: TreatmentPriority;
    low_priority?: TreatmentPriority;
  };
  // Legacy fields for backward compatibility
  advanced_insights?: {
    hormonal_correlation: string;
    microbiome_optimization: string;
    genetic_prediction: string;
    behavioral_modification: string;
    circadian_optimization: string;
    seasonal_adaptation: string;
  };
  follow_up_schedule?: {
    week_1_focus: string;
    week_3_focus: string;
    week_6_focus: string;
    month_3_focus: string;
    month_6_focus: string;
  };
  daily_routines?: {
    morning_steps: string[];
    morning_time: string;
    evening_steps: string[];
    evening_time: string;
  };
}