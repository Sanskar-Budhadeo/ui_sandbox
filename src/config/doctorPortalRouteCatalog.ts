/**
 * Catalog of routes that can be toggled on/off from
 * Clinic Settings → Portal Access.
 *
 * Adding a new route here exposes it to the toggle UI.
 * Missing keys default to ENABLED (so existing clinics are unaffected
 * until a clinic admin explicitly turns something off).
 */

import {
  LayoutDashboard,
  Calendar,
  CalendarDays,
  Plus,
  Video,
  UserCheck,
  Stethoscope,
  Box,
  BookOpen,
  ClipboardList,
  BarChart3,
  TrendingUp,
  Microscope,
  Brain,
  Monitor,
  Building2,
  Users,
  DollarSign,
  Package,
  FileBarChart,
  Receipt,
  Megaphone,
  Award,
  HeartHandshake,
  ShieldCheck,
} from 'lucide-react';

export type RouteGroup =
  | 'home'
  | 'appointments'
  | 'patients'
  | 'analytics'
  | 'docs'
  | 'kiosk'
  | 'admin';

export interface PortalRouteDef {
  key: string;
  title: string;
  href: string;
  icon: any;
  group: RouteGroup;
  /** If true, cannot be toggled off (e.g. calendar home). */
  required?: boolean;
}

/* ---------------- DOCTOR PORTAL ROUTES ---------------- */

export const doctorPortalRoutes: PortalRouteDef[] = [
  // Home — always on
  { key: 'doctor:calendar', title: 'Calendar', href: '/doctor', icon: Calendar, group: 'home', required: true },

  // Appointments
  { key: 'doctor:dashboard', title: 'Dashboard', href: '/doctor/dashboard', icon: LayoutDashboard, group: 'appointments' },
  { key: 'doctor:appointments', title: 'Appointments', href: '/doctor/appointments', icon: CalendarDays, group: 'appointments' },
  { key: 'doctor:new-session', title: 'New Session', href: '/doctor/new-session', icon: Plus, group: 'appointments' },
  { key: 'doctor:tele-consultations', title: 'Tele-Consult', href: '/doctor/tele-consultations', icon: Video, group: 'appointments' },

  // Patients
  { key: 'doctor:patients', title: 'Patients', href: '/doctor/patients', icon: UserCheck, group: 'patients' },
  { key: 'doctor:schedule', title: 'Schedule', href: '/doctor/schedule', icon: CalendarDays, group: 'appointments' },
  { key: 'doctor:dermasheet', title: 'DermaSheet', href: '/doctor/dermasheet', icon: Stethoscope, group: 'patients' },
  { key: 'doctor:digital-twin', title: 'Digital Twin', href: '/doctor/digital-twin', icon: Box, group: 'patients' },
  { key: 'doctor:education', title: 'Education Library', href: '/doctor/education', icon: BookOpen, group: 'patients' },
  { key: 'doctor:enquiries', title: 'Enquiries', href: '/doctor/enquiries', icon: ClipboardList, group: 'patients' },

  // Analytics
  { key: 'doctor:analytics', title: 'Patient Analytics', href: '/doctor/analytics', icon: BarChart3, group: 'analytics' },
  { key: 'doctor:outcomes', title: 'Outcomes', href: '/doctor/outcomes', icon: TrendingUp, group: 'analytics' },
  { key: 'doctor:analysis', title: 'Analysis Center', href: '/doctor/analysis', icon: Microscope, group: 'analytics' },
  { key: 'doctor:ai-feedback', title: 'AI Feedback', href: '/doctor/ai-feedback', icon: Brain, group: 'analytics' },

  // Docs
  { key: 'doctor:user-guide', title: 'User Guide', href: '/doctor/user-guide', icon: BookOpen, group: 'docs' },

  // Kiosk
  { key: 'doctor:kiosk', title: 'Kiosk Mode', href: '/doctor/kiosk', icon: Monitor, group: 'kiosk' },
];

/* ----------- CLINIC-ADMIN ROUTES AVAILABLE TO DOCTOR-ADMINS ----------- */

export const adminRoutesForDoctor: PortalRouteDef[] = [
  { key: 'admin:dashboard', title: 'Admin Dashboard', href: '/clinic-admin/dashboard', icon: LayoutDashboard, group: 'admin' },
  { key: 'admin:branches', title: 'Branches', href: '/clinic-admin/multi-branch', icon: Building2, group: 'admin' },
  { key: 'admin:staff', title: 'Staff', href: '/clinic-admin/staff', icon: Users, group: 'admin' },
  { key: 'admin:billing', title: 'Billing', href: '/clinic-admin/billing-hub', icon: Receipt, group: 'admin' },
  { key: 'admin:pricing', title: 'Pricing Catalog', href: '/clinic-admin/master/pricing-catalog', icon: DollarSign, group: 'admin' },
  { key: 'admin:inventory', title: 'Inventory', href: '/clinic-admin/inventory-hub', icon: Package, group: 'admin' },
  { key: 'admin:reports', title: 'MIS Reports', href: '/clinic-admin/reports-hub', icon: FileBarChart, group: 'admin' },
  { key: 'admin:marketing', title: 'Marketing', href: '/clinic-admin/marketing', icon: Megaphone, group: 'admin' },
  { key: 'admin:loyalty', title: 'Loyalty', href: '/clinic-admin/loyalty', icon: Award, group: 'admin' },
  { key: 'admin:insurance', title: 'Insurance', href: '/clinic-admin/insurance-claims', icon: HeartHandshake, group: 'admin' },
  { key: 'admin:audit', title: 'Audit Logs', href: '/clinic-admin/audit-logs', icon: ShieldCheck, group: 'admin' },
];

export const groupLabels: Record<RouteGroup, string> = {
  home: 'Home',
  appointments: 'Appointments',
  patients: 'Patients',
  analytics: 'Analytics & AI',
  docs: 'Docs',
  kiosk: 'Kiosk',
  admin: 'Administration',
};

export interface PortalAccessConfig {
  doctorRoutes: Record<string, boolean>;
  adminRoutesOnDoctor: Record<string, boolean>;
  /** Show the "Clinic Admin Portal" shortcut in the doctor sidebar. Default true. */
  clinicAdminPortalLink?: boolean;
}

export const DEFAULT_PORTAL_ACCESS: PortalAccessConfig = {
  doctorRoutes: {},
  adminRoutesOnDoctor: {},
  clinicAdminPortalLink: true,
};

/**
 * Apply default: missing key on doctorRoutes => enabled,
 * missing key on adminRoutesOnDoctor => DISABLED (opt-in).
 */
export const isDoctorRouteEnabled = (
  cfg: PortalAccessConfig | null | undefined,
  key: string
): boolean => {
  const v = cfg?.doctorRoutes?.[key];
  return v === undefined ? true : v !== false;
};

export const isAdminRouteEnabled = (
  cfg: PortalAccessConfig | null | undefined,
  key: string
): boolean => {
  return cfg?.adminRoutesOnDoctor?.[key] === true;
};

export const isClinicAdminPortalLinkEnabled = (
  cfg: PortalAccessConfig | null | undefined
): boolean => cfg?.clinicAdminPortalLink !== false;

