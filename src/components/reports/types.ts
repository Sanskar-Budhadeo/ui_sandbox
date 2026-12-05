
// Import hair types from the correct location
import { HairAnalysis as HairAnalysisType } from "@/types/hair-analysis";

export type HairAnalysis = HairAnalysisType;

// Import and use the updated SkinAnalysis type
import { 
  SkinAnalysis as SkinAnalysisType, 
  SkinConcern,
  CareRecommendation, 
  SunDamageSign,
  SkinTone,
  SkinTexture,
  PoreAnalysis,
  SkinMoisture,
  IngredientExplanation
} from "@/types/skin-analysis";

export type { 
  SkinConcern,
  CareRecommendation,
  SunDamageSign,
  SkinTone,
  SkinTexture,
  PoreAnalysis,
  SkinMoisture,
  IngredientExplanation
};

export type SkinAnalysis = SkinAnalysisType;

// Update ProductCategory to include "medicine"
export type ProductCategory = "medicine" | "cosmetic" | "hair" | "skin" | "neutral" | "hair_product";

// Enhanced CosmeticAnalysis type with comprehensive lifestyle integration
export interface CosmeticAnalysis {
  skin_safety_index: number;
  comedogenic_rating: number;
  environmental_impact_score: number;
  shelf_life_stability: number;
  skin_type_compatibility?: {
    dry: boolean;
    oily: boolean;
    sensitive: boolean;
    combination: boolean;
  };
  ingredients?: string[];
  warnings?: string[];
  usage_guidelines?: string;
  product_usage_description?: string;
  storage_requirements?: string;
  // Enhanced fields for comprehensive analysis
  age_specific_analysis?: {
    age_groups?: {
      teens?: string;
      young_adults?: string;
      mature_adults?: string;
      seniors?: string;
    };
    pregnancy_safety?: {
      safe_during_pregnancy?: boolean;
      safe_during_nursing?: boolean;
      pregnancy_notes?: string;
    };
  };
  ingredient_intelligence?: {
    active_ingredients?: Array<{
      name: string;
      concentration: string;
      benefits: string;
    }>;
    allergen_warnings?: string[];
    clean_beauty_score?: number;
    ingredient_interactions?: string[];
  };
  authenticity_verification?: {
    counterfeit_indicators?: {
      security_features_present?: boolean;
      packaging_quality_score?: number;
      batch_number_valid?: boolean;
      qr_code_present?: boolean;
      hologram_present?: boolean;
    };
    authenticity_confidence?: number;
    verification_notes?: string;
  };
  lifestyle_integration?: {
    seasonal_usage?: {
      summer_recommendations?: string;
      winter_recommendations?: string;
      climate_considerations?: string;
    };
    routine_integration?: {
      morning_routine?: string;
      evening_routine?: string;
      frequency_recommendations?: string;
      layering_order?: string;
      wait_times?: string;
    };
    makeup_compatibility?: {
      primer_effects?: string;
      foundation_compatibility?: string;
      setting_recommendations?: string;
    };
  };
  scientific_analysis?: {
    ph_level_assessment?: string;
    clinical_claims?: string[];
    dermatologist_testing?: string;
    regulatory_compliance?: {
      fda_approved?: boolean;
      eu_compliant?: boolean;
      certifications?: string[];
    };
  };
  // Existing personalization fields
  personalization_analysis?: {
    user_profile_match: string;
    compatibility_summary: string;
    recommended_usage_frequency?: string;
  };
  user_profile_compatibility?: {
    skin_compatibility_score?: number;
    hair_compatibility_score?: number;
    overall_match_percentage: number;
  };
  personalized_recommendations?: string[];
  personalized_warnings?: string[];
  product_category_type?: 'skin' | 'hair' | 'both';
}

// Medicine Analysis type - Updated to include product_attributes
export interface MedicineAnalysis {
  id?: string;
  safety_score: number | null;
  authenticity_score: number | null;
  usage_complexity_score: number | null;
  risk_factor_rating: number | null;
  ingredients?: string[];
  warnings?: string[];
  usage_guidelines?: string;
  storage_requirements?: string;
  expiry_date?: string | null;
  dosage_form?: string;
  route_of_administration?: string;
  drug_interactions?: string[];
  food_restrictions?: string[];
  counterfeit_indicators?: any;
  dosage_details?: any;
  product_attributes?: {
    positive?: Array<{
      code: string;
      label: string;
      color?: string;
    }> | string[];
    negative?: Array<{
      code: string;
      label: string;
    }> | string[];
  } | null;
}

// Add missing SurfaceAnalysis type
export type SurfaceAnalysis = {
  cuticle_health: string;
  texture: string;
  shine: string;
};

export type Analysis =
  | {
      type: "cosmetic";
      safety_score: number | null;
      authenticity_score: number | null;
      usage_complexity_score: number | null;
      risk_factor_rating: number | null;
      ingredients: string[] | null;
      warnings: string[] | null;
      usage_guidelines: string | null;
      storage_requirements: string | null;
    }
  | {
      type: "medicine";
      safety_score: number | null;
      authenticity_score: number | null;
      usage_complexity_score: number | null;
      risk_factor_rating: number | null;
      ingredients: string[] | null;
      warnings: string[] | null;
      usage_guidelines: string | null;
      storage_requirements: string | null;
    };

export type Report = {
  id: string;
  scan_id: string;
  safety_score: number | null;
  authenticity_score: number | null;
  usage_complexity_score: number | null;
  risk_factor_rating: number | null;
  ingredients: string[] | null;
  warnings: string[] | null;
  usage_guidelines: string | null;
  storage_requirements: string | null;
  created_at: string;
};
