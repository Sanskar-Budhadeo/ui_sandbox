/**
 * Device-level login persistence.
 *
 * - On the phone apps the Supabase login is mirrored into Capacitor Preferences
 *   (native app storage), so Android clearing WebView storage can't log people out.
 * - "Remember this device": when switched off, the login is dropped the next
 *   time the app/tab is opened from cold (sessionStorage marker is gone).
 * - Role cache: each portal checks the role once at login and trusts it on
 *   reopen; background checks only sign out on a definitive "no access".
 */
import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

type SupaStorage = {
  getItem: (k: string) => string | null | Promise<string | null>;
  setItem: (k: string, v: string) => void | Promise<void>;
  removeItem: (k: string) => void | Promise<void>;
};

const REMEMBER_KEY = 'medikno.rememberDevice';
const ALIVE_KEY = 'medikno.sessionAlive';
const ROLE_KEY = 'medikno.roleCache';

const isNative = () => {
  try { return Capacitor.isNativePlatform(); } catch { return false; }
};

export function getRememberDevice(): boolean {
  try { return localStorage.getItem(REMEMBER_KEY) !== '0'; } catch { return true; }
}

export function setRememberDevice(remember: boolean) {
  try {
    localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
    sessionStorage.setItem(ALIVE_KEY, '1');
  } catch { /* ignore */ }
  if (isNative()) Preferences.set({ key: REMEMBER_KEY, value: remember ? '1' : '0' }).catch(() => {});
}

/** True when this is a cold start on a device that chose not to be remembered. */
function shouldDropOnColdStart(): boolean {
  try {
    const cold = !sessionStorage.getItem(ALIVE_KEY);
    sessionStorage.setItem(ALIVE_KEY, '1');
    return cold && localStorage.getItem(REMEMBER_KEY) === '0';
  } catch {
    return false;
  }
}

const isAuthKey = (k: string) => /^sb-.*-auth-token/.test(k);

export function wrapAuthStorage(inner: SupaStorage | undefined): SupaStorage | undefined {
  if (typeof window === 'undefined' || !inner) return inner;
  const drop = shouldDropOnColdStart();
  if (drop) {
    try {
      Object.keys(localStorage).filter(isAuthKey).forEach(k => localStorage.removeItem(k));
      localStorage.removeItem(ROLE_KEY);
    } catch { /* ignore */ }
  }
  const native = isNative();
  let nativeCleared = !drop || !native;

  return {
    getItem: async (key) => {
      if (native && !nativeCleared) {
        nativeCleared = true;
        await Preferences.remove({ key }).catch(() => {});
        return null;
      }
      const v = await inner.getItem(key);
      if (v || !native) return v;
      // WebView storage was wiped by the OS — restore from native storage.
      const { value } = await Preferences.get({ key }).catch(() => ({ value: null as string | null }));
      if (value) { try { localStorage.setItem(key, value); } catch { /* ignore */ } }
      return value;
    },
    setItem: async (key, value) => {
      await inner.setItem(key, value);
      if (native) await Preferences.set({ key, value }).catch(() => {});
    },
    removeItem: async (key) => {
      await inner.removeItem(key);
      if (native) await Preferences.remove({ key }).catch(() => {});
    },
  };
}

interface RoleCacheEntry { userId: string; role: string; verifiedAt: number }

function readRoleCache(): Record<string, RoleCacheEntry> {
  try { return JSON.parse(localStorage.getItem(ROLE_KEY) || '{}'); } catch { return {}; }
}

/** Returns the cached role for this portal if it belongs to the signed-in user. */
export function getCachedRole(portal: string, userId: string | undefined | null): string | null {
  if (!userId) return null;
  const e = readRoleCache()[portal];
  return e && e.userId === userId ? e.role : null;
}

export function setCachedRole(portal: string, userId: string, role: string) {
  try {
    const all = readRoleCache();
    all[portal] = { userId, role, verifiedAt: Date.now() };
    localStorage.setItem(ROLE_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}

export function clearCachedRole(portal?: string) {
  try {
    if (!portal) { localStorage.removeItem(ROLE_KEY); return; }
    const all = readRoleCache();
    delete all[portal];
    localStorage.setItem(ROLE_KEY, JSON.stringify(all));
  } catch { /* ignore */ }
}
