
export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  medical_conditions: string[] | null;
  allergies: string[] | null;
  created_at: string;
  updated_at: string;
  age: number | null;
  weight: number | null;
  height: number | null;
  profile_completed: boolean;
  phone: string | null;
  gender: string | null;
  birth_date: string | null;
  preferred_categories: string[] | null;
  avatar_url: string | null;
  address_line1: string | null;
  address_line2: string | null;
  city: string | null;
  state: string | null;
  postal_code: string | null;
  country: string | null;
  // Skin scan parameters
  skin_type: 'oily' | 'dry' | 'sensitive' | 'combination' | 'normal' | null;
  skin_concerns: string[] | null;
  sensitivity_level: 'low' | 'medium' | 'high' | null;
  skin_tone: 'light' | 'medium' | 'dark' | 'deep' | null;
  skin_shade: 'very-light' | 'light' | 'light-medium' | 'medium' | 'medium-dark' | 'dark' | 'very-dark' | null;
  hydration_level: number | null;
  sebum_production: 'low' | 'normal' | 'high' | null;
  sun_sensitivity: 'low' | 'medium' | 'high' | null;
  skin_scan_completed: boolean;
  skin_scan_date: string | null;
  // Hair scan parameters
  hair_type: string | null;
  hair_density: string | null;
  hair_porosity: string | null;
  scalp_condition: string | null;
  hair_concerns: string[] | null;
  hair_scan_completed: boolean;
  hair_scan_date: string | null;
  // Demographics
  blood_group: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  occupation: string | null;
  marital_status: string | null;
  nationality: string | null;
  preferred_language: string | null;
  id_type: string | null;
  id_number: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
};
