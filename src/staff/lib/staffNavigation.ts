import {
  Activity,
  BookOpen,
  Building2,
  Calendar,
  ClipboardList,
  ClipboardSignature,
  Clock,
  FlaskConical,
  Headphones,
  Layers,
  ListChecks,
  MessageCircle,
  Pill,
  Receipt,
  ScanLine,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { staffPortalRoutes } from '@/config/portalRouteCatalog';
import { rolesForStaffRouteKey } from '@/shared/lib/roles/staffRoleScreens';
import { getPermissions } from '../utils/permissions';

export type StaffNavGroup = 'quick' | 'stations' | 'utilities' | 'docs';

export interface StaffNavItem {
  path: string;
  label: string;
  description: string;
  icon: LucideIcon;
  group: StaffNavGroup;
  permission?: string;
  roles?: string[];
}

const staffKeyByHref = new Map(staffPortalRoutes.map((r) => [r.href, r.key]));

export const STAFF_QUICK_ACTION_ITEMS: StaffNavItem[] = [
  { path: '/staff/overview', label: 'Overview', description: 'Role overview, shift tasks & quick actions', icon: Activity, group: 'quick' },
  { path: '/staff/calendar', label: 'Calendar', description: 'Multi-provider schedule & room slots', icon: Calendar, group: 'quick' },
  { path: '/staff/follow-ups', label: 'Follow-up Calendar', description: 'Scheduled care follow-ups & recalls', icon: Calendar, group: 'quick' },
  { path: '/staff/quick-register', label: 'Quick Register', description: 'Fast patient intake & family linking', icon: Users, group: 'quick' },
  { path: '/staff/walk-ins', label: 'Walk-ins', description: 'Enquiry log & walk-in conversion', icon: Users, group: 'quick' },
  { path: '/staff/tasks', label: 'Daily Tasks', description: 'Opening & closing branch checklists', icon: Activity, group: 'quick' },
  { path: '/staff/task-board', label: 'Task Board', description: 'Team tasks, priorities & due items', icon: ListChecks, group: 'quick' },
  { path: '/staff/team-chat', label: 'Team Chat & Reminders', description: 'Clinic team threads & reminders', icon: MessageCircle, group: 'quick' },
  { path: '/staff/handover', label: 'Shift Handover', description: 'Shift notes, pending items & escalations', icon: ClipboardSignature, group: 'quick' },
  { path: '/staff/casesheet-scan', label: 'Scan Case Sheet', description: 'AI OCR digitization of paper sheets', icon: ScanLine, group: 'quick' },
  { path: '/staff/case-sheets', label: 'Case Sheets', description: 'Read-only clinical notes directory', icon: ClipboardList, group: 'quick' },
  { path: '/staff/patients', label: 'Patients', description: 'Clinic patient registry & profiles', icon: Users, group: 'quick' },
  { path: '/staff/dermasheet', label: 'DermaSheet', description: 'Open patient clinical consultation sheet', icon: Layers, group: 'quick' },
  { path: '/staff/my-attendance', label: 'My Attendance', description: 'Geofence QR punch & shift roster', icon: Clock, group: 'quick' },
];

export const STAFF_STATION_ITEMS: StaffNavItem[] = [
  { path: '/staff/front-desk', label: 'Front Desk', description: 'Arrivals queue, check-in & tokens', icon: Users, group: 'stations', permission: 'canCheckInPatients' },
  { path: '/staff/support', label: 'Customer Support', description: 'Patient tickets & follow-up calls', icon: Headphones, group: 'stations', permission: 'canViewSupportDashboard' },
  { path: '/staff/whatsapp-inbox', label: 'WhatsApp Hub', description: 'Unread patient chats & templates', icon: MessageCircle, group: 'stations' },
  { path: '/staff/paramedic', label: 'Paramedic', description: 'Pre-visit triage & vitals capture', icon: Activity, group: 'stations', permission: 'canRecordVitals' },
  { path: '/staff/nurse', label: 'Vitals Station', description: 'Nursing vitals & room preparation', icon: Activity, group: 'stations', permission: 'canEditCaseSheets' },
  { path: '/staff/lab', label: 'Lab Portal', description: 'Sample collection & diagnostic orders', icon: FlaskConical, group: 'stations', permission: 'canViewLabOrders' },
  { path: '/staff/pharmacy', label: 'Pharmacy', description: 'Prescription dispensing & stock', icon: Pill, group: 'stations', permission: 'canDispenseMedications' },
  { path: '/staff/billing', label: 'Billing', description: 'Invoices, receipts & payment collection', icon: Receipt, group: 'stations', permission: 'canViewInvoices' },
  { path: '/staff/marketing', label: 'Marketing & CRM', description: 'Campaigns, leads & patient outreach', icon: Users, group: 'stations', permission: 'canViewMarketingDashboard' },
  { path: '/staff/counsellor', label: 'Counsellor Station', description: 'Treatment counselling & packages', icon: Users, group: 'stations', permission: 'canViewAIReport' },
  { path: '/staff/branch-admin', label: 'Branch Admin', description: 'Branch staff roster, kiosks & settings', icon: Building2, group: 'stations', permission: 'canManageStaff' },
];

export const STAFF_UTILITY_ITEMS: StaffNavItem[] = [
  { path: '/staff/cash-register/open', label: 'Open Cash Register', description: 'Start shift cash drawer float', icon: Receipt, group: 'utilities', roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/cash-register/close', label: 'Close & Reconcile', description: 'End-of-day cash reconciliation', icon: Receipt, group: 'utilities', roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/petty-cash', label: 'Petty Cash', description: 'Branch petty cash vouchers & log', icon: Receipt, group: 'utilities', roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/cash-register/audit', label: 'Cash Audit Log', description: 'Shift register discrepancy audit', icon: Receipt, group: 'utilities', roles: ['billing_staff', 'branch_admin'] },
  { path: '/staff/wallet-topup', label: 'Wallet Top-up', description: 'Add prepaid balance to patient wallet', icon: Receipt, group: 'utilities' },
  { path: '/staff/redeem', label: 'Redemption', description: 'Redeem loyalty points & vouchers', icon: Receipt, group: 'utilities' },
];

export const STAFF_DOC_ITEMS: StaffNavItem[] = [
  { path: '/staff/user-guide', label: 'User Guide', description: 'Step-by-step staff workflow manual', icon: BookOpen, group: 'docs' },
];

/** Filter navigation items by role permissions, role allow-list, and clinic route toggles. */
export function getVisibleStaffNavigation(
  staffRole: string | undefined | null,
  isRouteEnabled: (routeKey: string) => boolean,
) {
  const role = (staffRole || 'front_desk') as any;
  const permissions = getPermissions(role);

  const isItemEnabled = (path: string) => {
    const k = staffKeyByHref.get(path);
    return !k || isRouteEnabled(k);
  };

  const roleCanOpen = (path: string) => {
    const def = staffPortalRoutes.find((r) => r.href === path);
    if (!def) return true;
    const allowed = rolesForStaffRouteKey(def.key);
    return allowed.length === 0 || allowed.includes(role);
  };

  const quick = STAFF_QUICK_ACTION_ITEMS.filter((i) => isItemEnabled(i.path) && roleCanOpen(i.path));
  const stations = STAFF_STATION_ITEMS
    .filter((i) => !i.permission || !!(permissions as any)[i.permission])
    .filter((i) => isItemEnabled(i.path) && roleCanOpen(i.path));
  const utilities = STAFF_UTILITY_ITEMS
    .filter((i) => !i.roles || i.roles.includes(role))
    .filter((i) => isItemEnabled(i.path) && roleCanOpen(i.path));
  const docs = STAFF_DOC_ITEMS.filter((i) => isItemEnabled(i.path));

  return { quick, stations, utilities, docs };
}
