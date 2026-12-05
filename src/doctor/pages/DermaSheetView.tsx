import React, { useEffect } from 'react';
import { useLocation, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { DermaSheet } from '@/doctor/components/DermaSheet';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { Button } from '@/components/ui/button';
import { Home, UserRound, Printer, Loader2 } from 'lucide-react';
import { patientProfileBase } from '@/lib/patientProfilePath';
import { supabase } from '@/integrations/supabase/client';
import { printPrescriptionDocument } from '@/lib/prescriptions/prescriptionTemplate';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import { History, ClipboardList, FileSignature } from 'lucide-react';
import { IntakeFormDialog } from '@/doctor/components/DermaSheet/IntakeFormDialog';
import { CompletePatientHistoryDialog } from '@/components/patient-history/CompletePatientHistoryDialog';
import { PackageConsentViewerDialog } from '@/components/packages/PackageConsentViewerDialog';

export default function DermaSheetView() {
  const { patientId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const profileHref = `${patientProfileBase(pathname)}/${patientId}`;
  const homeHref = pathname.startsWith('/clinic-admin') ? '/clinic-admin/dashboard' : pathname.startsWith('/staff') ? '/staff/calendar' : '/doctor';
  const { setActions, clearActions } = useDoctorHeaderActions();
  const [printing, setPrinting] = React.useState(false);
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [intakeOpen, setIntakeOpen] = React.useState(false);
  const [packageConsentOpen, setPackageConsentOpen] = React.useState(false);
  const { clinic: currentClinic } = useClinic();
  const [profileClinicId, setClinicId] = React.useState<string | null>(null);
  const clinicId = currentClinic?.id || profileClinicId;
  React.useEffect(() => {
    if (!user?.id) return;
    (supabase as any).from('doctor_profiles').select('clinic_id').eq('user_id', user.id).maybeSingle().then(({ data }: any) => setClinicId(data?.clinic_id || null));
  }, [user?.id]);

  const handlePrintLatest = async () => {
    if (!patientId) return;
    if (!clinicId) { toast.error('Clinic not loaded yet — try again'); return; }
    setPrinting(true);
    try {
      const { data, error } = await supabase
        .from('prescriptions')
        .select('id')
        .eq('patient_id', patientId)
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) {
        toast.info('No prescriptions yet for this patient');
        return;
      }
      await printPrescriptionDocument(data.id);
    } catch (e: any) {
      toast.error(e?.message || 'Could not print the prescription');
    } finally {
      setPrinting(false);
    }
  };

  const tokenId = searchParams.get('tokenId') || undefined;
  const sessionId = searchParams.get('sessionId') || undefined;
  const caseSheetId = searchParams.get('caseSheetId') || searchParams.get('sheetId') || searchParams.get('id') || undefined;
  const procedureSessionId = searchParams.get('procedureSessionId') || undefined;
  const appointmentId = searchParams.get('appointmentId') || undefined;

  useEffect(() => {
    return () => clearActions();
  }, [clearActions]);

  if (!patientId || !user?.id) {
    return (
      <div className="flex items-center justify-center h-full">
        <p className="text-muted-foreground">Invalid patient or session</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border bg-background">
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => navigate(homeHref)}>
          <Home className="h-3.5 w-3.5 mr-1" /> Home
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => navigate(profileHref)}>
          <UserRound className="h-3.5 w-3.5 mr-1" /> Go to profile
        </Button>
        <Button variant="default" size="sm" className="h-7 text-xs" onClick={() => setHistoryOpen(true)}>
          <History className="h-3.5 w-3.5 mr-1" /> Complete History
        </Button>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setIntakeOpen(true)}>
          <ClipboardList className="h-3.5 w-3.5 mr-1" /> See Intake Form
        </Button>
        <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setPackageConsentOpen(true)}>
          <FileSignature className="h-3.5 w-3.5 mr-1" /> Package Consents
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs" disabled={printing} onClick={handlePrintLatest}>
          {printing ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Printer className="h-3.5 w-3.5 mr-1" />} Print prescription
        </Button>
      </div>
      <CompletePatientHistoryDialog open={historyOpen} onOpenChange={setHistoryOpen} patientId={patientId} clinicId={clinicId} />
      <IntakeFormDialog open={intakeOpen} onOpenChange={setIntakeOpen} patientId={patientId} clinicId={clinicId} appointmentId={appointmentId} />
      <PackageConsentViewerDialog open={packageConsentOpen} onOpenChange={setPackageConsentOpen} patientId={patientId} clinicId={clinicId} />
      <div className="flex-1 min-h-0">
        <DermaSheet
          patientId={patientId}
          doctorId={user.id}
          tokenId={tokenId}
          sessionId={sessionId}
          caseSheetId={caseSheetId}
          procedureSessionId={procedureSessionId}
          appointmentId={appointmentId}
          clinicId={clinicId || undefined}
          onHeaderActionsReady={setActions}
          onClose={() => navigate(pathname.startsWith('/doctor') ? '/doctor/dermasheet' : profileHref)}
        />
      </div>
    </div>
  );
}
