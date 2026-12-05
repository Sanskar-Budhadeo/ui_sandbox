import { ClinicTrialProvider } from '@/clinic-admin/contexts/ClinicTrialContext';
import TrialECRF from '@/shared/modules/clinical-trials/TrialECRF';

export default function ClinicTrialECRF() {
  return (
    <ClinicTrialProvider>
      <TrialECRF />
    </ClinicTrialProvider>
  );
}
