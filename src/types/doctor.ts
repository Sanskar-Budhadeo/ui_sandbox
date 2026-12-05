
export interface DoctorProfile {
  id: string;
  user_id: string;
  medical_license_number: string;
  specialization: string[];
  clinic_name?: string;
  clinic_address?: string;
  clinic_logo_url?: string;
  years_of_experience?: number;
  credentials: string[];
  phone?: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
  max_branches: number;
  max_kiosks: number;
  license_tier: 'basic' | 'professional' | 'enterprise' | 'unlimited';
  license_expires_at?: string;
  license_notes?: string;
  // Multi-doctor clinic fields
  clinic_id?: string;
  is_clinic_owner?: boolean;
  // Multi-branch scheduling
  default_branch_id?: string;
}

export interface DoctorBranchSchedule {
  id: string;
  clinic_id: string;
  doctor_id: string;
  branch_id: string;
  day_of_week: number; // 0-6, Sunday to Saturday
  start_time: string;
  end_time: string;
  is_active: boolean;
  effective_from?: string;
  effective_until?: string;
  created_at: string;
  updated_at: string;
}

export interface ClinicBranch {
  id: string;
  doctor_id: string;
  branch_name: string;
  branch_code: string;
  address?: string;
  phone?: string;
  email?: string;
  is_active: boolean;
  settings?: any;
  created_at: string;
  updated_at: string;
}

export interface KioskDevice {
  id: string;
  doctor_id: string;
  branch_id?: string;
  device_name: string;
  device_code: string;
  login_pin: string;
  last_login?: string;
  status: 'active' | 'inactive' | 'maintenance';
  device_settings?: any;
  created_at: string;
  updated_at: string;
}

export interface KioskSessionLog {
  id: string;
  kiosk_device_id: string;
  session_start: string;
  session_end?: string;
  patients_processed: number;
  created_at: string;
}

export interface DoctorPatientRelationship {
  id: string;
  doctor_id: string;
  patient_id: string;
  relationship_status: 'active' | 'inactive' | 'pending';
  consent_given: boolean;
  consent_date?: string;
  created_at: string;
  updated_at: string;
}

export interface PatientPhotoProfile {
  id: string;
  patient_id: string;
  doctor_id: string;
  profile_type: 'face' | 'hair' | 'skin_area';
  zone_name: string;
  image_url: string;
  capture_date: string;
  notes?: string;
  created_at: string;
}

export interface MedicalAnalysisReport {
  id: string;
  patient_id: string;
  doctor_id: string;
  analysis_type: 'skin' | 'hair' | 'combined';
  photo_profile_ids: string[];
  medical_findings: any;
  treatment_recommendations: any;
  severity_assessment?: string;
  follow_up_required: boolean;
  follow_up_date?: string;
  report_status: 'draft' | 'completed' | 'reviewed';
  created_at: string;
  updated_at: string;
}

export interface MedicalTreatmentPlan {
  id: string;
  patient_id: string;
  doctor_id: string;
  report_id?: string;
  treatment_type: string;
  treatment_details: any;
  duration_weeks?: number;
  medications?: any;
  procedures?: any;
  lifestyle_changes: string[];
  follow_up_schedule?: any;
  plan_status: 'active' | 'completed' | 'modified' | 'discontinued';
  created_at: string;
  updated_at: string;
}

export interface PatientProgressTracking {
  id: string;
  patient_id: string;
  doctor_id: string;
  baseline_report_id?: string;
  current_report_id?: string;
  progress_metrics?: any;
  improvement_percentage?: number;
  treatment_effectiveness?: string;
  notes?: string;
  tracking_date: string;
  created_at: string;
}
