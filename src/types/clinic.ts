// Clinic types for multi-doctor clinic architecture

export type ClinicAdminRole = 'owner' | 'manager' | 'staff_admin' | 'finance_admin' | 'operations_admin';

export interface Clinic {
  id: string;
  clinic_name: string;
  clinic_code: string;
  clinic_logo_url?: string;
  address?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  state_code?: string;
  is_active: boolean;
  settings?: Record<string, any>;
  license_tier_id?: string;
  created_at: string;
  updated_at: string;
}

export interface LicenseTier {
  id: string;
  tier_name: string;
  tier_label: string;
  max_branches: number;
  max_kiosks: number;
  description?: string;
  display_order: number;
  is_active: boolean;
}

export interface ClinicAdmin {
  id: string;
  clinic_id: string;
  user_id: string;
  admin_role: ClinicAdminRole;
  created_at: string;
  updated_at: string;
}

export interface ClinicPatientRelationship {
  id: string;
  clinic_id: string;
  patient_id: string;
  registered_by_doctor_id?: string;
  relationship_status: string;
  consent_given: boolean;
  consent_date?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface ClinicDoctor {
  id: string;
  user_id: string;
  clinic_id: string;
  is_clinic_owner: boolean;
  medical_license_number: string;
  specialization?: string[];
  credentials?: string[];
  clinic_name?: string;
  clinic_address?: string;
  is_verified: boolean;
  // Profile info
  full_name?: string;
  email?: string;
  phone?: string;
  avatar_url?: string;
}

export interface ClinicWithDetails extends Clinic {
  doctors_count?: number;
  patients_count?: number;
  branches_count?: number;
}
