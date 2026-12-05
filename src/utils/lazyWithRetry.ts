import { lazy, type ComponentType } from 'react';

const RELOAD_FLAG = 'chunk-reload';

/**
 * React.lazy wrapper that survives stale chunk hashes after a deploy.
 * Retries the dynamic import once (cache-busted), then falls back to a
 * single full page reload so the browser fetches the new asset manifest.
 */
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      const mod = await factory();
      sessionStorage.removeItem(RELOAD_FLAG);
      return mod;
    } catch (error) {
      // Second attempt — transient network failures usually clear here.
      try {
        return await factory();
      } catch {
        if (!sessionStorage.getItem(RELOAD_FLAG)) {
          sessionStorage.setItem(RELOAD_FLAG, '1');
          window.location.reload();
          // Never resolves; the reload takes over.
          return await new Promise<{ default: T }>(() => {});
        }
        throw error;
      }
    }
  });
}
