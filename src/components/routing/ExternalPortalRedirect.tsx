import { useEffect } from 'react';
import { BrandSplash } from '@/components/BrandSplash';
import { getPortalUrl, PortalKey } from '@/lib/portalUrls';

/**
 * Sends a professional URL that landed on the consumer app to the portal that
 * actually owns it (example.com, example.com, example.com …).
 *
 * Used so old bookmarks such as example.com/doctor do not dead-end on a
 * blank screen — the consumer build no longer contains those portals at all.
 */
export function ExternalPortalRedirect({
  portal,
  mode = 'login',
}: {
  portal: PortalKey;
  mode?: 'login' | 'home';
}) {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = getPortalUrl(portal, mode);
    // A relative path means this environment has no separate host for that
    // portal (local preview / consumer-only build served off a plain host) —
    // the portal simply is not part of this bundle, so go home instead of
    // bouncing between two paths that both live here.
    if (!/^https?:\/\//i.test(url)) {
      window.location.replace('/');
      return;
    }
    window.location.replace(url);
  }, [portal, mode]);

  return <BrandSplash />;
}
