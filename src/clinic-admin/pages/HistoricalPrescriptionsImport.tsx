/**
 * Clinic-wide bulk upload of old prescriptions / case sheets.
 * Files are named with the clinic patient ID (e.g. CP00123.pdf) and matched
 * automatically; everything lands in one review table before saving.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useClinicAdminAuth } from '@/clinic-admin/hooks/useClinicAdminAuth';
import { HistoricalPrescriptionOCR } from '@/clinic-admin/components/HistoricalPrescriptionOCR';
import { Card, CardContent } from '@/components/ui/card';

export default function HistoricalPrescriptionsImport() {
  const { clinicId, loading } = useClinicAdminAuth();
  const queryClient = useQueryClient();

  if (loading) {
    return <div className="p-6 text-sm text-muted-foreground">Loading…</div>;
  }

  if (!clinicId) {
    return (
      <Card className="border-border">
        <CardContent className="p-6 text-sm text-muted-foreground">
          Your account is not linked to a clinic yet, so historical records cannot be uploaded.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <HistoricalPrescriptionOCR
        clinicId={clinicId}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey: ['patient-journey'] });
          queryClient.invalidateQueries({ queryKey: ['consultation-notes'] });
        }}
      />
    </div>
  );
}
