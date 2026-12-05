/**
 * Single source of truth for "where does a staff member land?".
 *
 * Rule: every staff role lands on the shared clinic calendar (`/staff/calendar`).
 * The calendar is open to all staff, so a role can never land on a screen it is
 * not allowed to open. Each role's own station screen is a separate concept and
 * is listed in `STAFF_STATION_ROUTE` (used by the sidebar and staff onboarding).
 */

import { StaffRole } from '@/config/roleConfig';

/** The screen every staff member opens after login / on "back to dashboard". */
export const STAFF_LANDING_ROUTE = '/staff/calendar';

/** The role's own station screen (deep link target, not the landing screen). */
export const STAFF_STATION_ROUTE: Record<StaffRole, string> = {
  front_desk: '/staff/front-desk',
  receptionist: '/staff/front-desk',
  counsellor: '/staff/counsellor',
  customer_support: '/staff/support',
  marketing: '/staff/marketing',
  nurse: '/staff/nurse',
  therapist: '/staff/nurse',
  paramedic: '/staff/paramedic',
  doctor: '/staff/paramedic',
  lab_technician: '/staff/lab',
  technician: '/staff/lab',
  pharmacist: '/staff/pharmacy',
  billing_staff: '/staff/billing',
  accountant: '/staff/billing',
  branch_admin: '/staff/branch-admin',
  manager: '/staff/branch-admin',
};

/** Landing screen for a role. Always the calendar; unknown roles included. */
export const staffLandingRoute = (_role?: string | null): string => STAFF_LANDING_ROUTE;

/** Station screen for a role, falling back to the shared landing screen. */
export const staffStationRoute = (role?: string | null): string =>
  (role && STAFF_STATION_ROUTE[role as StaffRole]) || STAFF_LANDING_ROUTE;
