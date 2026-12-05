import { matchRouteByPath } from '@/config/portalRouteCatalog';

/**
 * Resolve the header title for a pathname from the portal route catalog.
 * Used by the portal shells so each screen shows its own name in the single
 * top bar (pages no longer render their own visible <h1>).
 */
export const resolveRouteTitle = (pathname: string, fallback = 'Dashboard'): string => {
  const match = matchRouteByPath(pathname);
  return match?.label || fallback;
};
