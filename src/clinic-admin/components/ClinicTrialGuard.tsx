import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useClinic } from '@/hooks/useClinic';
import { useClinicTrialAccess } from '@/hooks/useClinicTrialAccess';
import { Loader2 } from 'lucide-react';

export const ClinicTrialGuard = ({ children }: { children: ReactNode }) => {
  const { clinic, loading: clinicLoading } = useClinic();
  const { status, loading: trialLoading } = useClinicTrialAccess(clinic?.id || null);

  if (clinicLoading || trialLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (status !== 'approved') {
    return <Navigate to="/clinic-admin/clinical-trials" replace />;
  }

  return <>{children}</>;
};
