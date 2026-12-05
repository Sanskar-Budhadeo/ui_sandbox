import React, { createContext, useContext, useState, useMemo, ReactNode } from 'react';

interface AdminHeaderActionsContextType {
  setActions: (node: React.ReactNode) => void;
  clearActions: () => void;
  actions: React.ReactNode | null;
}

const AdminHeaderActionsContext = createContext<AdminHeaderActionsContextType>({
  setActions: () => {},
  clearActions: () => {},
  actions: null,
});

export const useAdminHeaderActions = () => useContext(AdminHeaderActionsContext);

interface AdminHeaderActionsProviderProps {
  children: ReactNode;
}

export const AdminHeaderActionsProvider: React.FC<AdminHeaderActionsProviderProps> = ({ children }) => {
  const [actions, setActionsState] = useState<React.ReactNode | null>(null);

  const contextValue = useMemo(() => ({
    setActions: (node: React.ReactNode) => setActionsState(node),
    clearActions: () => setActionsState(null),
    actions,
  }), [actions]);

  return (
    <AdminHeaderActionsContext.Provider value={contextValue}>
      {children}
    </AdminHeaderActionsContext.Provider>
  );
};
