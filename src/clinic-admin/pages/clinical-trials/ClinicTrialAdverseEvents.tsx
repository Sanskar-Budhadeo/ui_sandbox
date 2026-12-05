import { ClinicTrialProvider } from '@/clinic-admin/contexts/ClinicTrialContext';
import TrialAdverseEvents from '@/shared/modules/clinical-trials/TrialAdverseEvents';

export default function ClinicTrialAdverseEvents() {
  return (
    <ClinicTrialProvider>
      <TrialAdverseEvents />
    </ClinicTrialProvider>
  );
}
