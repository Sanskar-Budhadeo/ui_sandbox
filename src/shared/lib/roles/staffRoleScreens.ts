/**
 * Which staff-portal screens belong to each role ("their own screens").
 *
 * Used in two places:
 *  - `StaffRoutes` / `StaffSidebar` to keep a role inside its own station
 *  - Clinic Admin → Access Management role picker, to apply the
 *    "Only their own screens" preset in one click.
 */

import { StaffRole, ALL_STAFF_ROLES } from '@/config/roleConfig';
import { staffPortalRoutes } from '@/config/portalRouteCatalog';

/** Screens every staff member may use, regardless of role. */
export const SHARED_STAFF_ROUTE_KEYS = ['staff:calendar', 'staff:user-guide', 'staff:tasks', 'staff:task-board', 'staff:team-chat', 'staff:handover'];

/** Station screens owned by each role. */
export const STAFF_ROLE_OWN_ROUTE_KEYS: Record<StaffRole, string[]> = {
  front_desk: [
    'staff:calendar',
    'staff:front-desk',
    'staff:overview',
    'staff:patients',
    'staff:dermasheet',
    'staff:quick-register',
    'staff:walk-ins',
    'staff:case-sheets',
    'staff:casesheet-scan',
    'staff:scan',
    // Reception raises and settles bills at the desk.
    'staff:billing',
    'staff:wallet-topup',
    'staff:redeem',
    'staff:whatsapp-inbox',
  ],
  receptionist: [
    'staff:calendar',
    'staff:front-desk',
    'staff:overview',
    'staff:patients',
    'staff:dermasheet',
    'staff:quick-register',
    'staff:walk-ins',
    'staff:case-sheets',
    'staff:casesheet-scan',
    'staff:scan',
    'staff:billing',
    'staff:wallet-topup',
    'staff:redeem',
    'staff:whatsapp-inbox',
  ],
  customer_support: ['staff:support', 'staff:quick-register', 'staff:walk-ins', 'staff:whatsapp-inbox'],
  marketing: ['staff:marketing', 'staff:support', 'staff:whatsapp-inbox'],
  paramedic: ['staff:paramedic', 'staff:nurse', 'staff:case-sheets', 'staff:patients', 'staff:dermasheet', 'staff:calendar', 'staff:front-desk'],
  doctor: ['staff:paramedic', 'staff:nurse', 'staff:case-sheets', 'staff:casesheet-scan', 'staff:scan', 'staff:patients', 'staff:dermasheet', 'staff:calendar', 'staff:front-desk'],
  nurse: ['staff:nurse', 'staff:casesheet-scan', 'staff:case-sheets', 'staff:scan', 'staff:patients', 'staff:dermasheet', 'staff:calendar', 'staff:front-desk'],
  therapist: ['staff:nurse', 'staff:case-sheets', 'staff:casesheet-scan', 'staff:scan', 'staff:patients', 'staff:dermasheet', 'staff:calendar', 'staff:front-desk'],
  lab_technician: ['staff:lab', 'staff:case-sheets'],
  technician: ['staff:lab', 'staff:case-sheets'],
  pharmacist: ['staff:pharmacy', 'staff:case-sheets'],
  billing_staff: ['staff:billing', 'staff:wallet-topup', 'staff:redeem'],
  accountant: ['staff:billing', 'staff:wallet-topup', 'staff:redeem'],
  counsellor: ['staff:counsellor', 'staff:overview', 'staff:quick-register', 'staff:walk-ins', 'staff:whatsapp-inbox'],
  branch_admin: staffPortalRoutes.map((r) => r.key),
  manager: staffPortalRoutes.map((r) => r.key),
};

/** Full allow-list (own + shared) for a role. */
export const staffRouteKeysForRole = (role: StaffRole): string[] => {
  if (role === 'branch_admin' || role === 'manager') return staffPortalRoutes.map((r) => r.key);
  return Array.from(
    new Set([...(STAFF_ROLE_OWN_ROUTE_KEYS[role] ?? []), ...SHARED_STAFF_ROUTE_KEYS])
  );
};

/** Roles allowed on a given staff route key (branch_admin always passes). */
export const rolesForStaffRouteKey = (routeKey: string): StaffRole[] =>
  ALL_STAFF_ROLES.filter((role) => staffRouteKeysForRole(role).includes(routeKey));
