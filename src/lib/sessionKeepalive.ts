/**
 * Session keepalive: proactively refresh the Supabase session when the tab
 * regains focus, and retry once on PGRST301 (JWT expired) errors so the UI
 * doesn't go empty after long idle periods.
 */
import type { QueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

let installed = false;
let refreshing: Promise<void> | null = null;

async function refreshOnce() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      await supabase.auth.refreshSession();
    } catch (e) {
      console.warn('[sessionKeepalive] refreshSession failed', e);
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export function installSessionKeepalive(queryClient: QueryClient) {
  if (installed || typeof window === 'undefined') return;
  installed = true;

  const onVisible = async () => {
    if (document.visibilityState !== 'visible') return;
    const { data } = await supabase.auth.getSession();
    const exp = data.session?.expires_at ? data.session.expires_at * 1000 : 0;
    // Refresh if expired or expiring within 2 minutes
    if (!exp || exp - Date.now() < 2 * 60 * 1000) {
      await refreshOnce();
    }
    queryClient.invalidateQueries({
      predicate: (query) => query.isStale(),
      refetchType: 'active',
    });
  };

  document.addEventListener('visibilitychange', onVisible);
  // Phone apps: resume token refresh when the app comes back to the front.
  import('@capacitor/core').then(({ Capacitor }) => {
    if (!Capacitor.isNativePlatform()) return;
    import('@capacitor/app').then(({ App }) => {
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) { supabase.auth.startAutoRefresh(); onVisible(); }
        else supabase.auth.stopAutoRefresh();
      });
    }).catch(() => {});
  }).catch(() => {});
  window.addEventListener('focus', onVisible);
  window.addEventListener('online', onVisible);

  // Global retry-on-JWT-expired: react-query default queryFn retry
  const currentDefaults = queryClient.getDefaultOptions();
  queryClient.setDefaultOptions({
    ...currentDefaults,
    queries: {
      ...currentDefaults.queries,
      retry: (failureCount, error: any) => {
        const code = error?.code || error?.cause?.code;
        const msg: string = error?.message || '';
        const isJwt = code === 'PGRST301' || /JWT expired/i.test(msg);
        if (isJwt && failureCount < 2) {
          // Fire & forget refresh; react-query will retry the queryFn
          refreshOnce();
          return true;
        }
        return failureCount < 1;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
    },
  });
}
