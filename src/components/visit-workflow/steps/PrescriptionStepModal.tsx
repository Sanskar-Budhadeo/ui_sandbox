import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { QuickPrescriptionDialog } from '@/doctor/components/QuickPrescriptionDialog';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import { fetchLatestPatientAnalysis, resolveWorkflowDoctorId, fetchClinicDoctorId, type LatestPatientAnalysis } from '@/lib/visitWorkflowClinicalContext';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

/**
 * Bespoke step modal for Prescription. Wraps QuickPrescriptionDialog and
 * enriches it with the latest AI scan context (facial / hair / targeted skin)
 * so the AI tab can prefill diagnosis and treatment context.
 */
const PrescriptionStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, appointmentId, onCompleted,
}) => {
  const { doctorProfile } = useDoctorAuth();
  const [patientName, setPatientName] = useState('');
  const [clinicId, setClinicId] = useState<string | undefined>(undefined);
  const [analysis, setAnalysis] = useState<LatestPatientAnalysis | null>(null);
  const [resolvedDoctorId, setResolvedDoctorId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open || !patientId) return;
    let cancelled = false;
    setLoading(true);
    (async () => {
      const [{ data: prof }, { data: rel }, latest] = await Promise.all([
        (supabase as any).from('profiles').select('full_name').eq('id', patientId).maybeSingle(),
        (supabase as any).from('clinic_patient_relationships').select('clinic_id').eq('patient_id', patientId).maybeSingle(),
        fetchLatestPatientAnalysis(patientId),
      ]);
      if (cancelled) return;
      const resolvedClinic = (rel as any)?.clinic_id ?? doctorProfile?.clinic_id ?? undefined;
      setPatientName((prof as any)?.full_name ?? '');
      setClinicId(resolvedClinic);
      setAnalysis(latest);
      let docId = resolveWorkflowDoctorId(doctorProfile);
      if (!docId) docId = await fetchClinicDoctorId(resolvedClinic);
      if (!cancelled) {
        setResolvedDoctorId(docId);
        setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [open, patientId, doctorProfile?.clinic_id, doctorProfile?.id]);

  if (!open || loading || !resolvedDoctorId) return null;

  return (
    <QuickPrescriptionDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          // visit-completeness is data-driven: invalidating only ticks
          // the step if a prescription was actually persisted.
          onCompleted();
          onClose();
        }
      }}
      patientId={patientId}
      appointmentId={appointmentId}
      patientName={patientName}
      doctorId={resolvedDoctorId}
      clinicId={clinicId}
      initialTab={analysis ? 'ai' : 'template'}
      reportType={analysis?.prescriptionReportType}
      analysisContext={analysis?.context}
      diagnosisFromAnalysis={analysis?.diagnosis}
      sessionId={analysis?.sessionId}
    />
  );
};

export default PrescriptionStepModal;
