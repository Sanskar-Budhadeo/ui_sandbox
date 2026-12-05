/**
 * Centralized Role Configuration
 * Single source of truth for all role hierarchies across the application
 */

// ============= Admin Roles =============
export type AdminRole = 'analyst' | 'deployment_officer' | 'admin' | 'super_admin';

export const ADMIN_ROLE_HIERARCHY: Record<AdminRole, number> = {
  analyst: 1,
  deployment_officer: 2,
  admin: 3,
  super_admin: 4,
} as const;

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  analyst: 'Analyst',
  deployment_officer: 'Deployment Officer',
  admin: 'Admin',
  super_admin: 'Super Admin',
};

// ============= Admin Capabilities =============
/**
 * Capability-based access for lateral admin roles (e.g. Deployment Officer),
 * which cannot be expressed by the analyst < admin < super_admin ladder alone.
 *
 * Roles mapped to 'all' keep the existing hierarchy behaviour.
 * Roles mapped to an array are RESTRICTED: they only see/reach nav items and
 * routes tagged with one of their capabilities.
 */
export type AdminCapability =
  | 'deployment'
  | 'users'
  | 'staff'
  | 'doctors'
  | 'gps'
  | 'clinics'
  | 'clinical_config'
  | 'pharmacy'
  | 'support'
  | 'audit'
  | 'templates'
  | 'docs';

export const DEPLOYMENT_OFFICER_CAPABILITIES: AdminCapability[] = [
  'deployment',
  'users',
  'staff',
  'doctors',
  'gps',
  'clinics',
  'clinical_config',
  'pharmacy',
  'support',
  'audit',
  'templates',
  'docs',
];

export const ADMIN_ROLE_CAPABILITIES: Record<AdminRole, AdminCapability[] | 'all'> = {
  analyst: 'all',
  deployment_officer: DEPLOYMENT_OFFICER_CAPABILITIES,
  admin: 'all',
  super_admin: 'all',
};

/** True when the role is limited to an explicit capability whitelist. */
export function isRestrictedAdminRole(role: AdminRole | null | undefined): boolean {
  if (!role) return false;
  return Array.isArray(ADMIN_ROLE_CAPABILITIES[role]);
}

export function hasAdminCapability(
  role: AdminRole | null | undefined,
  capability?: AdminCapability
): boolean {
  if (!role) return false;
  const caps = ADMIN_ROLE_CAPABILITIES[role];
  if (caps === 'all') return true;
  if (!capability) return false;
  return caps.includes(capability);
}


/** Landing route for restricted lateral admin roles. */
export const ADMIN_ROLE_HOME_ROUTE: Partial<Record<AdminRole, string>> = {
  deployment_officer: '/admin/deployment',
};

// ============= Staff Roles =============
export type StaffRole = 
  | 'front_desk' 
  | 'receptionist'
  | 'paramedic' 
  | 'doctor'
  | 'nurse' 
  | 'therapist'
  | 'lab_technician' 
  | 'pharmacist' 
  | 'technician' 
  | 'billing_staff' 
  | 'accountant'
  | 'marketing'
  | 'customer_support'
  | 'counsellor'
  | 'manager'
  | 'branch_admin';

export const STAFF_ROLE_HIERARCHY: Record<StaffRole, number> = {
  receptionist: 1,
  front_desk: 1,
  paramedic: 2,
  doctor: 3,
  nurse: 4,
  therapist: 5,
  lab_technician: 6,
  pharmacist: 7,
  technician: 8,
  billing_staff: 9,
  accountant: 9,
  marketing: 10,
  customer_support: 11,
  counsellor: 12,
  manager: 13,
  branch_admin: 14,
} as const;

export const STAFF_ROLE_LABELS: Record<StaffRole, string> = {
  front_desk: 'Receptionist / Front Desk',
  receptionist: 'Receptionist',
  paramedic: 'Paramedic',
  doctor: 'Doctor',
  nurse: 'Nurse',
  therapist: 'Therapist',
  lab_technician: 'Lab Technician',
  pharmacist: 'Pharmacist',
  technician: 'Technician',
  billing_staff: 'Billing Staff',
  accountant: 'Accountant',
  marketing: 'Marketing & CRM',
  customer_support: 'Customer Support',
  counsellor: 'Counsellor',
  manager: 'Manager',
  branch_admin: 'Branch Admin',
};

export const STAFF_ROLE_BADGE_COLORS: Record<StaffRole, string> = {
  front_desk: 'bg-pink-100 text-pink-700',
  receptionist: 'bg-pink-100 text-pink-700',
  paramedic: 'bg-red-100 text-red-700',
  doctor: 'bg-emerald-100 text-emerald-700',
  nurse: 'bg-green-100 text-green-700',
  therapist: 'bg-rose-100 text-rose-700',
  lab_technician: 'bg-cyan-100 text-cyan-700',
  pharmacist: 'bg-emerald-100 text-emerald-700',
  technician: 'bg-blue-100 text-blue-700',
  billing_staff: 'bg-orange-100 text-orange-700',
  accountant: 'bg-orange-100 text-orange-700',
  marketing: 'bg-indigo-100 text-indigo-700',
  customer_support: 'bg-teal-100 text-teal-700',
  counsellor: 'bg-amber-100 text-amber-700',
  manager: 'bg-indigo-100 text-indigo-700',
  branch_admin: 'bg-purple-100 text-purple-700',
};

/**
 * Legacy / DB-enum aliases that mean the same job as a canonical StaffRole.
 */
export const STAFF_ROLE_ALIASES: Record<string, StaffRole> = {
  front_office: 'front_desk',
  admin: 'branch_admin',
};

/** Maps any stored staff role value onto its canonical StaffRole. */
export function normalizeStaffRole(role: string | null | undefined): StaffRole | null {
  if (!role) return null;
  if (role in STAFF_ROLE_HIERARCHY) return role as StaffRole;
  return STAFF_ROLE_ALIASES[role] ?? null;
}

/** Label for any stored staff role value, including legacy aliases. */
export function staffRoleLabel(role: string | null | undefined): string {
  const canonical = normalizeStaffRole(role);
  if (canonical) return STAFF_ROLE_LABELS[canonical];
  return (role || '').replace(/_/g, ' ');
}

/** True when the value refers to the receptionist / front-desk job. */
export function isReceptionistRole(role: string | null | undefined): boolean {
  const norm = normalizeStaffRole(role);
  return norm === 'front_desk' || norm === 'receptionist';
}

export const ALL_STAFF_ROLES: StaffRole[] = [
  'manager',
  'branch_admin',
  'receptionist',
  'front_desk',
  'nurse',
  'therapist',
  'doctor',
  'paramedic',
  'pharmacist',
  'lab_technician',
  'technician',
  'billing_staff',
  'accountant',
  'marketing',
  'customer_support',
  'counsellor',
];

// ============= Permission Modules =============
export const PERMISSION_MODULES = [
  { key: 'appointments', label: 'Appointments' },
  { key: 'patients', label: 'Patients' },
  { key: 'billing', label: 'Billing & Finance' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'reports', label: 'Reports & Analytics' },
  { key: 'marketing', label: 'Marketing & CRM' },
  { key: 'hr', label: 'HR & Staff' },
  { key: 'equipment', label: 'Equipment & Resources' },
  { key: 'settings', label: 'Settings' },
] as const;

// ============= Clinic Admin Roles =============
export type ClinicAdminRole = 'owner' | 'manager' | 'staff_admin' | 'finance_admin' | 'operations_admin';

export const CLINIC_ADMIN_ROLE_HIERARCHY: Record<ClinicAdminRole, number> = {
  operations_admin: 1,
  finance_admin: 2,
  staff_admin: 3,
  manager: 4,
  owner: 5,
} as const;

export const CLINIC_ADMIN_ROLE_LABELS: Record<ClinicAdminRole, string> = {
  owner: 'Clinic Owner',
  manager: 'Clinic Manager',
  staff_admin: 'Staff Admin',
  finance_admin: 'Finance Admin',
  operations_admin: 'Operations Admin',
};

// ============= User Roles (from profiles/user_roles table) =============
export type UserRole = 'individual_user' | 'patient' | 'doctor' | 'staff' | 'clinic_admin' | 'admin' | 'gp';

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  individual_user: 'User',
  patient: 'Patient',
  doctor: 'Doctor',
  gp: 'General Physician',
  staff: 'Staff',
  clinic_admin: 'Clinic Admin',
  admin: 'System Admin',
};

// ============= Helper Functions =============

/**
 * Check if a user has the required role level or higher
 */
export function hasRequiredRole<T extends string>(
  userRole: T,
  requiredRole: T,
  hierarchy: Record<T, number>
): boolean {
  const userLevel = hierarchy[userRole] ?? 0;
  const requiredLevel = hierarchy[requiredRole] ?? 0;
  return userLevel >= requiredLevel;
}

/**
 * Check if admin has required admin role
 */
export function hasAdminRole(userRole: AdminRole, requiredRole: AdminRole): boolean {
  return hasRequiredRole(userRole, requiredRole, ADMIN_ROLE_HIERARCHY);
}

/**
 * Check if staff has required staff role
 */
export function hasStaffRole(userRole: StaffRole, requiredRole: StaffRole): boolean {
  return hasRequiredRole(userRole, requiredRole, STAFF_ROLE_HIERARCHY);
}

/**
 * Check if clinic admin has required clinic admin role
 */
export function hasClinicAdminRole(userRole: ClinicAdminRole, requiredRole: ClinicAdminRole): boolean {
  return hasRequiredRole(userRole, requiredRole, CLINIC_ADMIN_ROLE_HIERARCHY);
}

/**
 * Get role label for display
 */
export function getRoleLabel<T extends string>(role: T, labels: Record<T, string>): string {
  return labels[role] ?? role;
}

/**
 * Get badge variant based on role hierarchy level
 */
export function getRoleBadgeVariant<T extends string>(
  role: T,
  hierarchy: Record<T, number>
): 'default' | 'secondary' | 'outline' | 'destructive' {
  const level = hierarchy[role] ?? 0;
  const maxLevel = Math.max(...Object.values(hierarchy) as number[]);
  
  if (level === maxLevel) return 'default';
  if (level >= maxLevel * 0.7) return 'secondary';
  return 'outline';
}
