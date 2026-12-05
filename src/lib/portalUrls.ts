/**
 * Portal URL registry — resolves the correct login/entry URL for each
 * Medikno portal across environments.
 *
 * Production (hostname is example.com or *.example.com):
 *   Each portal lives on its own subdomain and is opened absolutely.
 *
 * Dev / preview / Lovable (any other host):
 *   All portals are served from the same origin as a single build, so
 *   we route locally to the portal path on the current origin.
 *
 * Override any URL at build time with the matching VITE_PORTAL_URL_*
 * environment variable — useful for staging.
 */

export type PortalKey =
  | 'consumer'
  | 'clinic'
  | 'admin'
  | 'gp'
  | 'gp-derma'
  | 'academy'
  | 'doctor'
  | 'kiosk'
  | 'dermatoscope';

export interface PortalDescriptor {
  key: PortalKey;
  label: string;
  description: string;
  /** Production subdomain host (no protocol). */
  prodHost: string;
  /** Env var name that overrides the resolved URL entirely. */
  envVar: string;
  /** Path used on the current origin in dev/preview builds. */
  localPath: string;
  /** Login path appended to prodHost when linking to the login screen. */
  loginPath: string;
  /**
   * `true` when this portal has its own live production subdomain today.
   * `false` means the portal exists only inside another variant's build
   * (e.g. doctor / dermatoscope / kiosk are served from `example.com`),
   * so cross-portal links must NOT open its `prodHost` in prod.
   */
  deployed: boolean;
}

export const PORTALS: PortalDescriptor[] = [
  {
    key: 'consumer',
    label: 'Patient App',
    description: 'Consumer mobile app — bookings, reports, wellness.',
    prodHost: 'app.sandbox.local',
    envVar: 'VITE_PORTAL_URL_CONSUMER',
    localPath: '/login',
    loginPath: '/login',
    deployed: true,
  },
  {
    key: 'clinic',
    label: 'Clinic Portal',
    description: 'Doctor + Clinic Admin + Staff (combined).',
    prodHost: 'clinic.sandbox.local',
    envVar: 'VITE_PORTAL_URL_CLINIC',
    localPath: '/portal-login',
    loginPath: '/portal-login',
    deployed: true,
  },
  {
    key: 'admin',
    label: 'Super Admin',
    description: 'Medikno HQ super-admin console.',
    prodHost: 'admin.sandbox.local',
    envVar: 'VITE_PORTAL_URL_ADMIN',
    localPath: '/admin/dashboard',
    loginPath: '/portal-login',
    deployed: true,
  },
  {
    key: 'gp-derma',
    label: 'GP Derma',
    description: 'General practitioners with dermatology add-on.',
    prodHost: 'gp-derma.sandbox.local',
    envVar: 'VITE_PORTAL_URL_GP_DERMA',
    localPath: '/gp-derma',
    loginPath: '/portal-login',
    deployed: true,
  },
  {
    key: 'gp',
    label: 'GP Portal',
    description: 'Non-derma general practitioners.',
    prodHost: 'gp.sandbox.local',
    envVar: 'VITE_PORTAL_URL_GP',
    localPath: '/gp',
    loginPath: '/portal-login',
    deployed: true,
  },
  {
    key: 'academy',
    label: 'Academy',
    description: 'Aesthetics & cosmetology academy portal.',
    prodHost: 'academy.sandbox.local',
    envVar: 'VITE_PORTAL_URL_ACADEMY',
    localPath: '/academy',
    loginPath: '/portal-login',
    deployed: true,
  },
  {
    key: 'dermatoscope',
    label: 'Dermatoscope',
    description: 'Mobile dermatoscope capture — served from the Clinic portal in production.',
    // No standalone deploy yet — falls through to example.com/dermatoscope-login.
    prodHost: 'clinic.sandbox.local',
    envVar: 'VITE_PORTAL_URL_DERMATOSCOPE',
    localPath: '/dermatoscope',
    loginPath: '/dermatoscope-login',
    deployed: false,
  },
  {
    key: 'kiosk',
    label: 'Kiosk',
    description: 'In-clinic self check-in tablet — served from the Clinic portal in production.',
    prodHost: 'clinic.sandbox.local',
    envVar: 'VITE_PORTAL_URL_KIOSK',
    localPath: '/kiosk',
    loginPath: '/kiosk/login',
    deployed: false,
  },
  {
    key: 'doctor',
    label: 'Doctor App (legacy)',
    description: 'Legacy standalone doctor mobile build — served from the Clinic portal in production.',
    prodHost: 'clinic.sandbox.local',
    envVar: 'VITE_PORTAL_URL_DOCTOR',
    localPath: '/doctor',
    loginPath: '/portal-login',
    deployed: false,
  },
];

const PROD_ROOT = 'sandbox.local';

export type PortalEnv = 'production' | 'staging' | 'development' | 'local';

export function detectPortalEnv(
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : '',
): PortalEnv {
  const h = hostname.toLowerCase();
  if (h === 'development.sandbox.local') return 'development';
  if (h === PROD_ROOT || h.endsWith(`.${PROD_ROOT}`)) {
    if (h === `staging.${PROD_ROOT}` || /-staging\.sandbox\.local$/i.test(h)) return 'staging';
    return 'production';
  }
  return 'local';
}

export function isProductionHost(
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : '',
): boolean {
  return detectPortalEnv(hostname) === 'production';
}

/** Convert a production host (`example.com`) into its staging twin (`example.com`). */
function toStagingHost(prodHost: string): string {
  const dot = prodHost.indexOf('.');
  if (dot < 0) return prodHost;
  const sub = prodHost.slice(0, dot);
  const rest = prodHost.slice(dot + 1);
  // If the subdomain already ends with `-staging`, don't double it.
  if (/-staging$/i.test(sub)) return prodHost;
  return `${sub}-staging.${rest}`;
}

/**
 * Resolve the entry URL for a portal.
 *
 * @param mode 'login' → login screen, 'home' → default landing inside portal.
 */
export function getPortalUrl(
  key: PortalKey,
  mode: 'login' | 'home' = 'login',
): string {
  const p = PORTALS.find((x) => x.key === key);
  if (!p) return '/';

  // Explicit env override wins in every environment.
  const override = (import.meta.env as Record<string, string | undefined>)[p.envVar];
  if (override) {
    return override.replace(/\/$/, '') + (mode === 'login' ? p.loginPath : '');
  }

  const env = detectPortalEnv();
  // Path used inside the destination build. Non-deployed portals live under
  // their host build (clinic.*) at `localPath`, so we always need a real path.
  const pathForHome = p.deployed ? '' : p.localPath;
  const path = mode === 'login' ? p.loginPath : pathForHome;

  if (env === 'production') {
    return `https://${p.prodHost}${path}`;
  }

  if (env === 'staging') {
    return `https://${toStagingHost(p.prodHost)}${path}`;
  }

  // example.com and local previews: single-origin build.
  return mode === 'login' ? p.loginPath : p.localPath;
}

export function getPortalDescriptor(key: PortalKey): PortalDescriptor | undefined {
  return PORTALS.find((p) => p.key === key);
}

/**
 * Which portal a hostname is supposed to serve, for hosts that have their own
 * deployment (app / clinic / admin / gp / gp-derma / academy, plus their
 * `-staging` twins). Returns `undefined` for example.com, localhost
 * and previews, where a single build serves every portal.
 *
 * Used as a runtime safety net: even if a build is shipped without the right
 * VITE_APP_VARIANT, example.com must never serve the professional portals.
 */
export function getHostPortalKey(
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : '',
): PortalKey | undefined {
  const env = detectPortalEnv(hostname);
  if (env !== 'production' && env !== 'staging') return undefined;

  const h = hostname.toLowerCase();
  const sub = h.replace(/-staging\./, '.').replace(`.${PROD_ROOT}`, '');

  const bySub: Record<string, PortalKey> = {
    app: 'consumer',
    clinic: 'clinic',
    admin: 'admin',
    gp: 'gp',
    'gp-derma': 'gp-derma',
    academy: 'academy',
  };
  return bySub[sub];
}
