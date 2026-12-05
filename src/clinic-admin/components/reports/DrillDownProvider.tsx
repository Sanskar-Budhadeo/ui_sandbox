import { createContext, useCallback, useContext, useState, ReactNode } from 'react';
import type { DrillRequest } from './drillDownTypes';
import { DrillDownSheet } from './DrillDownSheet';

interface DrillDownContextValue {
  open: (req: DrillRequest) => void;
  close: () => void;
}

const DrillDownContext = createContext<DrillDownContextValue | null>(null);

export function DrillDownProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<DrillRequest | null>(null);

  const open = useCallback((r: DrillRequest) => setReq(r), []);
  const close = useCallback(() => setReq(null), []);

  return (
    <DrillDownContext.Provider value={{ open, close }}>
      {children}
      <DrillDownSheet request={req} onClose={close} />
    </DrillDownContext.Provider>
  );
}

export function useDrillDown() {
  const ctx = useContext(DrillDownContext);
  if (!ctx) {
    // Safe no-op fallback so reports never crash if provider isn't mounted yet.
    return {
      open: () => console.warn('[useDrillDown] DrillDownProvider not mounted'),
      close: () => {},
    } as DrillDownContextValue;
  }
  return ctx;
}
