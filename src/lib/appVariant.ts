/**
 * App variant flag — set at build time via `VITE_APP_VARIANT`.
 *
 * Values:
 *   'consumer' (default) — full multi-portal build (dev / current example.com)
 *   'clinic'             — combined Doctor + Clinic-Admin + Staff portal
 *   'admin'              — Super-admin portal only
 *   'gp'                 — non-derma GP portal
 *   'gp-derma'           — GP-Derma portal
 *   'academy'            — Academy portal
 *   'doctor'             — legacy mobile doctor build (Capacitor)
 *   'kiosk'              — Kiosk tablet build (Capacitor)
 *   'dermatoscope'       — Dermatoscope mobile add-on (Capacitor)
 *
 * NOTE: `landing` is intentionally NOT a variant here. The marketing landing
 * page lives in a separate Lovable project (medikno-landing) that serves
 * example.com root. See docs/ARCHITECTURE.md §4.
 *
 * Used by App.tsx to mount a variant-specific route tree so each web
 * subdomain (or Capacitor wrapper) boots directly into the intended
 * portal instead of the consumer landing page.
 */
export type AppVariant =
  | 'unified'
  | 'consumer'
  | 'clinic'
  | 'admin'
  | 'gp'
  | 'gp-derma'
  | 'academy'
  | 'doctor'
  | 'kiosk'
  | 'dermatoscope'
  | 'attendance';

/**
 * `unified` = the all-portals build. It is only ever produced for the
 * development site and local previews (vite.config.ts refuses a
 * staging/production build that does not name an explicit variant), so a
 * missing VITE_APP_VARIANT can never silently ship every portal on a
 * single-purpose host such as example.com.
 */
export const APP_VARIANT: AppVariant =
  ((import.meta.env.VITE_APP_VARIANT as AppVariant | undefined) ?? 'unified');

export const isUnifiedVariant      = () => APP_VARIANT === 'unified';
export const isConsumerVariant     = () => APP_VARIANT === 'consumer';
export const isClinicVariant       = () => APP_VARIANT === 'clinic';
export const isAdminVariant        = () => APP_VARIANT === 'admin';
export const isGpVariant           = () => APP_VARIANT === 'gp';
export const isGpDermaVariant      = () => APP_VARIANT === 'gp-derma';
export const isAcademyVariant      = () => APP_VARIANT === 'academy';
export const isKioskVariant        = () => APP_VARIANT === 'kiosk';
export const isDermatoscopeVariant = () => APP_VARIANT === 'dermatoscope';
export const isAttendanceVariant   = () => APP_VARIANT === 'attendance';
