import type { StaffRole } from '@/config/roleConfig';

export interface OnboardingStep {
  id: number;
  title: string;
  description: string;
  icon: string;
}

export interface RosterEntry {
  day_of_week: number;
  start_time: string;
  end_time: string;
  enabled: boolean;
}

export interface OnboardingFormData {
  // Step 1 - Account
  full_name: string;
  email: string;
  phone: string;
  staff_role: StaffRole;
  notes: string;
  // Step 2 - Branch
  branch_id: string;
  // Step 3 - Payroll
  employee_code: string;
  department: string;
  employment_type: string;
  salary_type: string;
  base_salary: string;
  date_of_joining: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_name: string;
  // Step 4 - Roster
  roster_entries: RosterEntry[];
  // Step 5 - Attendance
  standard_shift_hours: string;
  overtime_enabled: boolean;
  late_threshold_minutes: string;
}
