
export interface CounterfeitIndicators {
  hologram_present: boolean;
  packaging_quality: string;
  batch_number_valid: boolean;
  security_features: string[];
  confidence_score?: number;
  authentication_methods?: string[];
}

export interface SkinTypeCompatibility {
  oily: boolean;
  dry: boolean;
  sensitive: boolean;
  combination: boolean;
}

export interface ProductAttribute {
  code: string;
  label: string;
  color?: string;
}

export interface DosageDetails {
  adult_dosage: string;
  pediatric_dosage?: string;
  maximum_daily_dose?: string;
  special_populations?: {
    elderly?: string;
    pregnancy?: string;
    renal_impairment?: string;
  };
}
