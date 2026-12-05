import React, { createContext, useContext, useState, useEffect, useRef } from 'react';

interface BranchContextType {
  selectedBranchId: string;
  setSelectedBranchId: (branchId: string) => void;
}

const BranchContext = createContext<BranchContextType | undefined>(undefined);

interface BranchProviderProps {
  children: React.ReactNode;
  /** Optional branch ID from roster-based auto-selection (useTodayBranch) */
  initialBranchId?: string | null;
}

export const BranchProvider: React.FC<BranchProviderProps> = ({ children, initialBranchId }) => {
  const hasManualOverride = useRef(false);
  
  const [selectedBranchId, setSelectedBranchIdState] = useState<string>(() => {
    const saved = localStorage.getItem('selectedBranchId');
    if (saved) return saved;
    const defaultBranch = localStorage.getItem('defaultBranchId');
    return defaultBranch || 'all';
  });

  // When initialBranchId arrives from roster lookup, apply it if no manual override
  useEffect(() => {
    if (initialBranchId && !hasManualOverride.current) {
      // Only auto-apply if no session override was already set
      const sessionOverride = sessionStorage.getItem('branchManualOverride');
      if (!sessionOverride) {
        setSelectedBranchIdState(initialBranchId);
        localStorage.setItem('selectedBranchId', initialBranchId);
      }
    }
  }, [initialBranchId]);

  const setSelectedBranchId = (branchId: string) => {
    hasManualOverride.current = true;
    sessionStorage.setItem('branchManualOverride', 'true');
    setSelectedBranchIdState(branchId);
  };

  useEffect(() => {
    localStorage.setItem('selectedBranchId', selectedBranchId);
  }, [selectedBranchId]);

  return (
    <BranchContext.Provider value={{ selectedBranchId, setSelectedBranchId }}>
      {children}
    </BranchContext.Provider>
  );
};

export const useBranchContext = () => {
  const context = useContext(BranchContext);
  if (context === undefined) {
    throw new Error('useBranchContext must be used within a BranchProvider');
  }
  return context;
};

/**
 * Optional variant — returns `null` instead of throwing when used outside a
 * BranchProvider (e.g. kiosk flows that pass an explicit branch via prop).
 * Always call this unconditionally to satisfy Rules of Hooks.
 */
export const useOptionalBranchContext = () => {
  const context = useContext(BranchContext);
  return context ?? null;
};
