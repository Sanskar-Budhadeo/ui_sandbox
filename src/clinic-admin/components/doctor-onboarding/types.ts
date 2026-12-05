import type { OnboardingStep, RosterEntry } from '../staff-onboarding/types';
import type { CredentialDraft } from '@/hooks/useProfessionalCredentials';

export type { OnboardingStep, RosterEntry };

export interface DoctorOnboardingFormData {
  // Step 1 - Account
  full_name: string;
  email: string;
  phone: string;
  medical_license_number: string;
  license_authority: string;
  license_expires_at: string;
  pending_credentials: CredentialDraft[];
  specialization: string;
  years_of_experience: string;
  credentials: string;
  // Step 2 - Branch
  branch_id: string;
  is_default_branch: boolean;
  // Step 3 - Schedule
  roster_entries: RosterEntry[];
  slot_duration_minutes: string;
  // Step 4 - Consultation
  consultation_fee: string;
  followup_fee: string;
  max_patients_per_day: string;
  // Step 5 - Payroll
  employee_code: string;
  department: string;
  employment_type: string;
  salary_type: string;
  base_salary: string;
  date_of_joining: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_name: string;
}

export const DOCTOR_STEPS: OnboardingStep[] = [
  { id: 1, title: 'Account', description: 'Doctor details', icon: 'Stethoscope' },
  { id: 2, title: 'Branch', description: 'Assign location', icon: 'MapPin' },
  { id: 3, title: 'Schedule', description: 'Weekly roster', icon: 'Calendar' },
  { id: 4, title: 'Consultation', description: 'Fees & settings', icon: 'Heart' },
  { id: 5, title: 'Payroll', description: 'Salary & bank', icon: 'DollarSign' },
  { id: 6, title: 'Review', description: 'Confirm & create', icon: 'CheckCircle' },
];

export const INITIAL_DOCTOR_FORM: DoctorOnboardingFormData = {
  full_name: '',
  email: '',
  phone: '',
  medical_license_number: '',
  license_authority: '',
  license_expires_at: '',
  pending_credentials: [],
  specialization: '',
  years_of_experience: '',
  credentials: '',
  branch_id: '',
  is_default_branch: true,
  roster_entries: [],
  slot_duration_minutes: '15',
  consultation_fee: '',
  followup_fee: '',
  max_patients_per_day: '',
  employee_code: '',
  department: 'Clinical',
  employment_type: 'full_time',
  salary_type: 'monthly',
  base_salary: '',
  date_of_joining: new Date().toISOString().split('T')[0],
  bank_account_number: '',
  bank_ifsc: '',
  bank_name: '',
};
