import { ClipboardCheck } from 'lucide-react';
import { useClinicAdminAuth } from '../hooks/useClinicAdminAuth';
import { MasterOnboardingChecklistView } from '../components/MasterOnboardingChecklistView';

export default function MasterOnboardingChecklist() {
  const { clinicId, clinic } = useClinicAdminAuth();

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="sr-only">
          <ClipboardCheck className="h-6 w-6 text-primary" />
          Onboarding Checklist
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Confirms every master import is completed for {clinic?.clinic_name ?? 'this clinic'} before go-live.
        </p>
      </div>

      <MasterOnboardingChecklistView clinicId={clinicId} clinicName={clinic?.clinic_name} />
    </div>
  );
}
