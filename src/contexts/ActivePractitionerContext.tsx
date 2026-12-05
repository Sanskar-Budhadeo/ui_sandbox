import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivePractitioner,
  readActivePractitioner,
  writeActivePractitioner,
} from '@/shared/practitioner/activePractitioner';

const AUTO_LOCK_MS = 15 * 60 * 1000;
const LAST_ACTIVITY_KEY = 'medikno.practitionerLastActivity';
const readLastActivity = () => Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);

interface ActivePractitionerContextValue {
  activePractitioner: ActivePractitioner | null;
  locked: boolean;
  /** Locks the station so the next person unlocks with their own PIN. */
  lock: () => void;
  /** Called after a successful PIN check. */
  setUnlocked: (p: Omit<ActivePractitioner, 'unlockedAt'>) => void;
  /** Continue without the PIN station (single-user device). */
  dismiss: () => void;
}

const ActivePractitionerContext = createContext<ActivePractitionerContextValue>({
  activePractitioner: null,
  locked: false,
  lock: () => {},
  setUnlocked: () => {},
  dismiss: () => {},
});

export const useActivePractitioner = () => useContext(ActivePractitionerContext);

export const ActivePractitionerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activePractitioner, setActivePractitioner] = useState<ActivePractitioner | null>(() =>
    readActivePractitioner()
  );
  // The unlocked person survives app restarts; after 15 min idle (even while
  // closed) the PIN screen returns. The device login itself is never touched.
  const [locked, setLocked] = useState(() => {
    const p = readActivePractitioner();
    return !!p && Date.now() - (readLastActivity() || Date.parse(p.unlockedAt)) >= AUTO_LOCK_MS;
  });
  const timer = useRef<number | null>(null);

  const lock = useCallback(() => {
    setLocked(true);
  }, []);

  const dismiss = useCallback(() => {
    setLocked(false);
  }, []);

  const setUnlocked = useCallback((p: Omit<ActivePractitioner, 'unlockedAt'>) => {
    const next: ActivePractitioner = { ...p, unlockedAt: new Date().toISOString() };
    setActivePractitioner(next);
    writeActivePractitioner(next);
    setLocked(false);
  }, []);

  // Auto-lock after inactivity (PIN again — never a sign-out), but only once
  // someone has unlocked with a PIN. Phones pause timers while the screen is
  // off, so we also compare the last-activity time when the app comes back.
  const lastActivity = useRef<number>(readLastActivity() || Date.now());
  useEffect(() => {
    if (!activePractitioner) return;

    const reset = () => {
      lastActivity.current = Date.now();
      try { localStorage.setItem(LAST_ACTIVITY_KEY, String(lastActivity.current)); } catch { /* ignore */ }
      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setLocked(true), AUTO_LOCK_MS);
    };
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastActivity.current >= AUTO_LOCK_MS) setLocked(true);
      else reset();
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach(e => window.addEventListener(e, reset, { passive: true }));
    document.addEventListener('visibilitychange', onVisible);
    if (!locked) reset();

    return () => {
      events.forEach(e => window.removeEventListener(e, reset));
      document.removeEventListener('visibilitychange', onVisible);
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [activePractitioner]);

  const value = useMemo(
    () => ({ activePractitioner, locked, lock, setUnlocked, dismiss }),
    [activePractitioner, locked, lock, setUnlocked, dismiss]
  );

  return (
    <ActivePractitionerContext.Provider value={value}>{children}</ActivePractitionerContext.Provider>
  );
};
