import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { DoctorRecommendationDialog } from '@/doctor/components/counselling/DoctorRecommendationDialog';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

const CounsellingStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, onCompleted,
}) => {
  const { doctorProfile } = useDoctorAuth();
  const [patientName, setPatientName] = useState('');
  const [clinicId, setClinicId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open || !patientId) return;
    let cancelled = false;
    (async () => {
      const [{ data: prof }, { data: rel }] = await Promise.all([
        (supabase as any).from('profiles').select('full_name').eq('id', patientId).maybeSingle(),
        (supabase as any).from('clinic_patient_relationships').select('clinic_id').eq('patient_id', patientId).maybeSingle(),
      ]);
      if (cancelled) return;
      setPatientName((prof as any)?.full_name ?? '');
      setClinicId((rel as any)?.clinic_id ?? doctorProfile?.clinic_id ?? undefined);
    })();
    return () => { cancelled = true; };
  }, [open, patientId, doctorProfile?.clinic_id]);

  if (!doctorProfile?.id || !clinicId) return null;

  return (
    <DoctorRecommendationDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCompleted();
          onClose();
        }
      }}
      patientId={patientId}
      patientName={patientName}
      doctorId={doctorProfile.id}
      clinicId={clinicId}
    />
  );
};

export default CounsellingStepModal;
