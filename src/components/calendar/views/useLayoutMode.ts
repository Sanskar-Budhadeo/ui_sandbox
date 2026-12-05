import { useEffect, useState } from 'react';
import { LayoutMode, LAYOUT_STORAGE_KEY } from './types';

const isValid = (v: any): v is LayoutMode =>
  ['vertical_day', 'horizontal_day', 'list', 'vertical_week', 'horizontal_week'].includes(v);

export function useLayoutMode(defaultMode: LayoutMode = 'vertical_day') {
  const [mode, setMode] = useState<LayoutMode>(() => {
    try {
      const v = localStorage.getItem(LAYOUT_STORAGE_KEY);
      return isValid(v) ? (v as LayoutMode) : defaultMode;
    } catch {
      return defaultMode;
    }
  });

  useEffect(() => {
    try { localStorage.setItem(LAYOUT_STORAGE_KEY, mode); } catch { /* noop */ }
  }, [mode]);

  return [mode, setMode] as const;
}
