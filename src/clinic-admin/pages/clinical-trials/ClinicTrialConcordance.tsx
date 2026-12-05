import { ClinicTrialProvider } from '@/clinic-admin/contexts/ClinicTrialContext';
import ConcordanceDashboard from '@/shared/modules/clinical-trials/ConcordanceDashboard';

export default function ClinicTrialConcordance() {
  return (
    <ClinicTrialProvider>
      <ConcordanceDashboard />
    </ClinicTrialProvider>
  );
}
