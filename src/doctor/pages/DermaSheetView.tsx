import React, { useEffect } from 'react';
import { useLocation, useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { DermaSheet } from '@/doctor/components/DermaSheet';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { useDoctorHeaderActions } from '@/doctor/components/layout/DoctorLayout';
import { patientProfileBase } from '@/lib/patientProfilePath';
import { supabase } from '@/integrations/supabase/client';
import { printPrescriptionDocument } from '@/lib/prescriptions/prescriptionTemplate';
import { toast } from 'sonner';
import { useClinic } from '@/hooks/useClinic';
import { IntakeFormDialog } from '@/doctor/components/DermaSheet/IntakeFormDialog';
import { CompletePatientHistoryDialog } from '@/components/patient-history/CompletePatientHistoryDialog';
import { PackageConsentViewerDialog } from '@/components/packages/PackageConsentViewerDialog';
import { cn } from '@/lib/utils';

export default function DermaSheetView() {
  const { patientId } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useDoctorAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const profileHref = `${patientProfileBase(pathname)}/${patientId}`;
  const isDoctorPortal = pathname.startsWith('/doctor');
  const homeHref = pathname.startsWith('/clinic-admin')
    ? '/clinic-admin/dashboard'
    : pathname.startsWith('/staff')
      ? '/staff/calendar'
      : '/doctor';
  const closeHref = isDoctorPortal
    ? '/doctor/dermasheet'
    : pathname.startsWith('/staff/dermasheet')
      ? '/staff/dermasheet'
      : profileHref;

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
    (supabase as any)
      .from('doctor_profiles')
      .select('clinic_id')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }: any) => setClinicId(data?.clinic_id || null));
  }, [user?.id]);

  const handlePrintLatest = async () => {
    if (!patientId) return;
    if (!clinicId) {
      toast.error('Clinic not loaded yet — try again');
      return;
    }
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
  const caseSheetId =
    searchParams.get('caseSheetId') || searchParams.get('sheetId') || searchParams.get('id') || undefined;
  const procedureSessionId = searchParams.get('procedureSessionId') || undefined;
  const appointmentId = searchParams.get('appointmentId') || undefined;

  useEffect(() => {
    return () => clearActions();
  }, [clearActions]);

  const effectiveDoctorId =
    user?.id ||
    (import.meta.env.VITE_SUPABASE_URL === 'https://sandbox.local'
      ? '00000000-0000-0000-0000-000000000002'
      : '');

  if (!patientId || !effectiveDoctorId) {
    return (
      <div className="flex items-center justify-center min-h-[100dvh] bg-[#0a0a0a] text-white/75 text-sm">
        <p>Invalid patient or session</p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col min-h-0 min-w-0 bg-background',
        isDoctorPortal ? 'h-full' : 'h-[100dvh]',
      )}
    >
      <CompletePatientHistoryDialog
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        patientId={patientId}
        clinicId={clinicId}
      />
      <IntakeFormDialog
        open={intakeOpen}
        onOpenChange={setIntakeOpen}
        patientId={patientId}
        clinicId={clinicId}
        appointmentId={appointmentId}
      />
      <PackageConsentViewerDialog
        open={packageConsentOpen}
        onOpenChange={setPackageConsentOpen}
        patientId={patientId}
        clinicId={clinicId}
      />
      <div className="flex-1 min-h-0 min-w-0">
        <DermaSheet
          patientId={patientId}
          doctorId={effectiveDoctorId}
          tokenId={tokenId}
          sessionId={sessionId}
          caseSheetId={caseSheetId}
          procedureSessionId={procedureSessionId}
          appointmentId={appointmentId}
          clinicId={clinicId || undefined}
          onHeaderActionsReady={setActions}
          onGoHome={() => navigate(homeHref)}
          onGoProfile={() => navigate(profileHref)}
          onOpenHistory={() => setHistoryOpen(true)}
          onOpenIntake={() => setIntakeOpen(true)}
          onOpenPackageConsents={() => setPackageConsentOpen(true)}
          onPrintLatestRx={handlePrintLatest}
          printingRx={printing}
          onClose={() => navigate(closeHref)}
        />
      </div>
    </div>
  );
}
