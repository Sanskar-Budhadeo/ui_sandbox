import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'dermasheet.panelsLocked';
const EVENT = 'dermasheet:panel-lock-change';

function read(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(STORAGE_KEY) === '1';
}

/**
 * Global "Lock side panels" preference for DermaSheet.
 * When locked, auto open/close behavior (hover-expand, hover-collapse)
 * should be suppressed; explicit user clicks still work.
 * Persists in localStorage and syncs across components in the same tab.
 */
export function usePanelLock() {
  const [locked, setLockedState] = useState<boolean>(read);

  useEffect(() => {
    const sync = () => setLockedState(read());
    window.addEventListener('storage', sync);
    window.addEventListener(EVENT, sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener(EVENT, sync);
    };
  }, []);

  const setLocked = useCallback((v: boolean) => {
    window.localStorage.setItem(STORAGE_KEY, v ? '1' : '0');
    setLockedState(v);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  const toggle = useCallback(() => setLocked(!read()), [setLocked]);

  return { locked, toggle, setLocked };
}
