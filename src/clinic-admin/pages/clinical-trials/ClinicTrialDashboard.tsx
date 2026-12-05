import { ClinicTrialProvider } from '@/clinic-admin/contexts/ClinicTrialContext';
import TrialDashboard from '@/shared/modules/clinical-trials/TrialDashboard';

export default function ClinicTrialDashboard() {
  return (
    <ClinicTrialProvider>
      <TrialDashboard />
    </ClinicTrialProvider>
  );
}
