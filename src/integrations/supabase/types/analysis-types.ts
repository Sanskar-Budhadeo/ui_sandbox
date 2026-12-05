
import { CounterfeitIndicators } from "./json-types";

export interface SpecialConsideration {
  type: "pregnancy" | "breastfeeding" | "alcohol" | "driving" | "kidney_liver" | "elderly" | "children" | "allergy" | "overdose";
  status: "safe" | "caution" | "avoid" | "consult_doctor";
  message: string;
}

interface DrugInteraction {
  interacting_substance: string;
  interaction_type: string;
  severity_level: string;
  mechanism: string;
  management_strategy: string;
  timing_recommendations: string;
}

interface GenericAlternative {
  brand_name: string;
  manufacturer: string;
  price_range_inr: string;
  availability: string;
  quality_rating: string;
}

interface SideEffects {
  common: string[];
  less_common: string[];
  rare: string[];
  severe_warning_signs: string[];
}

export interface MedicineAnalysis {
  id: string;
  report_id: string;
  safety_score: number | null;
  authenticity_score: number | null;
  usage_complexity_score: number | null;
  risk_factor_rating: number | null;
  ingredients: string[] | null;
  warnings: string[] | null;
  usage_guidelines: string | null;
  storage_requirements: string | null;
  expiry_date?: string | null;
  dosage_form?: string | null;
  route_of_administration?: string | null;
  drug_interactions?: string[] | null;
  food_restrictions?: string[] | null;
  counterfeit_indicators?: CounterfeitIndicators | null;
  created_at: string;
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
  special_considerations?: SpecialConsideration[];
  cost_information?: {
    estimated_price_range?: string;
    generic_available?: boolean;
    insurance_coverage?: string;
    cost_per_dose?: string;
  };
  timing_guidance?: {
    best_time_to_take?: string;
    missed_dose_instructions?: string;
    meal_timing?: string;
  };
  lifestyle_impact?: {
    driving_safety?: string;
    alcohol_interaction?: string;
    exercise_considerations?: string;
    work_considerations?: string;
  };
  plain_english_explanations?: {
    safety_explanation?: string;
    authenticity_explanation?: string;
    complexity_explanation?: string;
    risk_explanation?: string;
  };
  // New comprehensive fields from enhanced LLM
  comprehensive_drug_interactions?: DrugInteraction[];
  generic_alternatives?: GenericAlternative[];
  mechanism_of_action?: string;
  side_effects?: SideEffects;
  // New consumer-focused fields
  common_use_cases?: string[];
  when_to_see_doctor?: string[];
}
