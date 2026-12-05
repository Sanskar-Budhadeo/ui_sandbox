import React, { createContext, useContext, useState, useMemo, useCallback, ReactNode } from 'react';

interface ClinicAdminHeaderActionsContextType {
  setActions: (node: React.ReactNode) => void;
  clearActions: () => void;
  actions: React.ReactNode | null;
}

const ClinicAdminHeaderActionsContext = createContext<ClinicAdminHeaderActionsContextType>({
  setActions: () => {},
  clearActions: () => {},
  actions: null,
});

export const useClinicAdminHeaderActions = () => useContext(ClinicAdminHeaderActionsContext);

interface ClinicAdminHeaderActionsProviderProps {
  children: ReactNode;
}

export const ClinicAdminHeaderActionsProvider: React.FC<ClinicAdminHeaderActionsProviderProps> = ({ children }) => {
  const [actions, setActionsState] = useState<React.ReactNode | null>(null);
  const setActions = useCallback((node: React.ReactNode) => setActionsState(node), []);
  const clearActions = useCallback(() => setActionsState(null), []);

  const contextValue = useMemo(() => ({
    setActions,
    clearActions,
    actions,
  }), [actions, setActions, clearActions]);

  return (
    <ClinicAdminHeaderActionsContext.Provider value={contextValue}>
      {children}
    </ClinicAdminHeaderActionsContext.Provider>
  );
};
