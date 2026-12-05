export interface SetupWizardStep {
  id: number;
  title: string;
  description: string;
  icon: string;
  isOptional: boolean;
}

export interface ClinicSetupStatus {
  hasBranches: boolean;
  branchCount: number;
  hasKiosks: boolean;
  kioskCount: number;
  hasStaff: boolean;
  staffCount: number;
  hasDoctors: boolean;
  doctorCount: number;
  hasSchedules: boolean;
  scheduleCount: number;
  hasAdminRoles: boolean;
  adminCount: number;
  hasConfiguration: boolean;
  hasMasters: boolean;
  hasOwner?: boolean;
  ownerCount?: number;
  hasPatients?: boolean;
  patientCount?: number;
  procedureTypeCount: number;
  procedureCount: number;
  serviceCount: number;
  medicineCount: number;
  completionPercentage: number;
  isComplete: boolean;
  loading: boolean;
  fetchError?: boolean;
}

export interface NewStaffData {
  full_name: string;
  email: string;
  phone: string;
  staff_role: string;
  branch_id: string;
  notes: string;
}

export interface NewDoctorData {
  full_name: string;
  email: string;
  phone: string;
  medical_license_number: string;
  specialization: string;
}

export interface NewKioskData {
  device_name: string;
  branch_id: string;
  location: string;
  password: string;
}

export interface NewBranchData {
  branch_name: string;
  branch_code: string;
  address: string;
  google_maps_url?: string;
  phone: string;
  email: string;
  doctor_id: string;
}

export interface CreatedCredentials {
  email: string;
  password: string;
  name: string;
  type: 'staff' | 'doctor';
}

export const WIZARD_STEPS: SetupWizardStep[] = [
  {
    id: 1,
    title: 'Welcome',
    description: 'Setup overview',
    icon: 'Home',
    isOptional: false,
  },
  {
    id: 2,
    title: 'Branches',
    description: 'Manage locations',
    icon: 'MapPin',
    isOptional: false,
  },
  {
    id: 3,
    title: 'Doctors',
    description: 'Add physicians',
    icon: 'Stethoscope',
    isOptional: false,
  },
  {
    id: 4,
    title: 'Admin Roles',
    description: 'Assign admins',
    icon: 'ShieldCheck',
    isOptional: true,
  },
  {
    id: 5,
    title: 'Staff',
    description: 'Add team members',
    icon: 'Users',
    isOptional: true,
  },
  {
    id: 6,
    title: 'Kiosks',
    description: 'Self-service devices',
    icon: 'Monitor',
    isOptional: true,
  },
  {
    id: 7,
    title: 'Schedules',
    description: 'Weekly rosters',
    icon: 'Calendar',
    isOptional: true,
  },
  {
    id: 8,
    title: 'Configuration',
    description: 'Pricing & settings',
    icon: 'Settings',
    isOptional: true,
  },
  {
    id: 9,
    title: 'Masters',
    description: 'Catalog data',
    icon: 'Database',
    isOptional: true,
  },
  {
    id: 10,
    title: 'Review',
    description: 'Complete setup',
    icon: 'CheckCircle',
    isOptional: false,
  },
];

export const STAFF_ROLES = [
  { value: 'accountant', label: 'Accountant' },
  { value: 'branch_admin', label: 'Branch Admin' },
  { value: 'counsellor', label: 'Counsellor' },
  { value: 'doctor', label: 'Doctor' },
  { value: 'manager', label: 'Manager' },
  { value: 'nurse', label: 'Nurse' },
  { value: 'pharmacist', label: 'Pharmacist' },
  { value: 'receptionist', label: 'Receptionist' },
  { value: 'technician', label: 'Technician' },
  { value: 'therapist', label: 'Therapist' },
] as const;
