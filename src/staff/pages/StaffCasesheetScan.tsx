/**
 * Case-sheet scan for clinic staff.
 *
 * Same OCR → review → save flow as the clinic-admin page, but scoped to the
 * signed-in staff member's clinic so no super-admin / clinic-admin login is needed.
 */
import CasesheetScanImport from '@/shared/components/casesheets/CasesheetScanImport';
import { useStaffAuth } from '../hooks/useStaffAuth';
import { Card, CardContent } from '@/components/ui/card';
import { Loader2 } from 'lucide-react';

export default function StaffCasesheetScan() {
  const { user, staffProfile, loading } = useStaffAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-600" /> Loading your clinic…
      </div>
    );
  }

  if (!staffProfile?.clinic_id) {
    return (
      <Card className="rounded-2xl border-border/80 bg-card">
        <CardContent className="py-12 text-center text-sm text-muted-foreground">
          Your staff account is not linked to a clinic yet, so scans cannot be filed.
          Ask your clinic admin to assign you to a branch.
        </CardContent>
      </Card>
    );
  }

  return (
    <CasesheetScanImport
      clinicId={staffProfile.clinic_id}
      userId={user?.id ?? null}
      patientProfileBasePath="/staff/patient-profile"
    />
  );
}
