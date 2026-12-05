/**
 * Single source of truth for the post-login landing route per role.
 * Used by UnifiedLogin, consumer Login, and the public landing page (Index).
 *
 * `userType` (from auth.user_metadata.user_type) takes precedence when present
 * because it distinguishes super-admin (`admin`) from clinic-admin, which
 * `useUserRoles().primaryRole` may collapse together.
 */
import { APP_VARIANT, AppVariant } from '@/lib/appVariant';

export function getVariantHomeRoute(variant: AppVariant = APP_VARIANT): string {
  switch (variant) {
    case 'admin':
      return '/admin/dashboard';
    case 'clinic':
      return '/clinic-admin';
    case 'doctor':
      return '/doctor/calendar';
    case 'gp':
      return '/gp';
    case 'gp-derma':
      return '/gp-derma';
    case 'academy':
      return '/academy';
    case 'kiosk':
      return '/kiosk';
    case 'dermatoscope':
      return '/dermatoscope';
    case 'attendance':
      return '/attendance';
    case 'consumer':
    case 'unified':
    default:
      return '/dashboard';
  }
}

export function getRoleHomeRoute(primaryRole?: string | null, userType?: string | null): string {
  const r = (userType || primaryRole || '').toLowerCase();
  if (!r) return getVariantHomeRoute();

  switch (r) {
    case 'admin':
    case 'super_admin':
      return '/admin/dashboard';
    case 'clinic_admin':
      return '/clinic-admin'; // appointments calendar
    case 'doctor':
      return '/doctor/calendar';
    case 'gp':
      return '/gp';
    case 'branch_staff':
    case 'staff':
      return '/staff/calendar';
    case 'individual_user':
    case 'consumer':
      return '/dashboard';
    default:
      return getVariantHomeRoute();
  }
}
