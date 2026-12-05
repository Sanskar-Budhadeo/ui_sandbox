import { createContext, useContext, ReactNode } from 'react';
import { useClinic } from '@/hooks/useClinic';

interface ClinicTrialContextValue {
  clinicId: string | null;
}

const ClinicTrialContext = createContext<ClinicTrialContextValue>({ clinicId: null });

export const useClinicTrialContext = () => useContext(ClinicTrialContext);

export const ClinicTrialProvider = ({ children }: { children: ReactNode }) => {
  const { clinic } = useClinic();
  return (
    <ClinicTrialContext.Provider value={{ clinicId: clinic?.id || null }}>
      {children}
    </ClinicTrialContext.Provider>
  );
};
