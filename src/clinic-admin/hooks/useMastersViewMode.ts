import { useState, useCallback, useEffect } from 'react';

export type MastersViewMode = 'modern' | 'classic';

const STORAGE_KEY = 'medikno.clinicAdmin.mastersViewMode';
const EVENT_NAME = 'medikno:masters-view-mode-change';

function readStoredMode(): MastersViewMode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'classic' || raw === 'modern') return raw;
  } catch {
    // ignore storage access issues
  }
  return 'modern';
}

export function useMastersViewMode() {
  const [viewMode, setViewModeState] = useState<MastersViewMode>(readStoredMode);

  useEffect(() => {
    const onSync = () => setViewModeState(readStoredMode());
    window.addEventListener(EVENT_NAME, onSync);
    window.addEventListener('storage', onSync);
    return () => {
      window.removeEventListener(EVENT_NAME, onSync);
      window.removeEventListener('storage', onSync);
    };
  }, []);

  const setViewMode = useCallback((mode: MastersViewMode) => {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // ignore storage access issues
    }
    setViewModeState(mode);
    window.dispatchEvent(new Event(EVENT_NAME));
  }, []);

  const toggleViewMode = useCallback(() => {
    setViewMode(viewMode === 'modern' ? 'classic' : 'modern');
  }, [viewMode, setViewMode]);

  return {
    viewMode,
    setViewMode,
    toggleViewMode,
    isModern: viewMode === 'modern',
  };
}
