/**
 * Platform "View as clinic" (impersonation) session state.
 *
 * The session itself is recorded in `impersonation_sessions` for audit; this
 * module only keeps the *active* session pointer in localStorage so the clinic
 * portal can scope itself to the target clinic and show the exit banner.
 *
 * No elevated token is ever minted — the admin keeps their own session and RLS
 * still applies.
 */

const STORAGE_KEY = 'medikno.impersonation';

export interface ImpersonationState {
  sessionId: string;
  clinicId: string;
  clinicName: string;
  reason: string;
  expiresAt: string;
}

const listeners = new Set<() => void>();

const notify = () => listeners.forEach((fn) => fn());

export const getImpersonation = (): ImpersonationState | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ImpersonationState;
    if (!parsed?.clinicId || !parsed?.expiresAt) return null;
    if (new Date(parsed.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

export const getImpersonatedClinicId = (): string | null => getImpersonation()?.clinicId ?? null;

export const setImpersonation = (state: ImpersonationState) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  notify();
};

export const clearImpersonation = () => {
  localStorage.removeItem(STORAGE_KEY);
  notify();
};

export const subscribeImpersonation = (fn: () => void) => {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
};
