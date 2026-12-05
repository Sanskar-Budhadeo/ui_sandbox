import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { QuickInvoiceSheet } from '@/components/billing/QuickInvoiceSheet';
import { useDoctorAuth } from '@/doctor/hooks/useDoctorAuth';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

/**
 * Bespoke Invoice modal — uses the same QuickInvoiceSheet shown by the calendar
 * header so the UX is identical, with the current patient pre-selected.
 */
const InvoiceStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, appointmentId, onCompleted, clinicId: passedClinicId,
}) => {
  const { doctorProfile } = useDoctorAuth();
  const [patientName, setPatientName] = useState('');
  const [clinicId, setClinicId] = useState<string | undefined>(passedClinicId || undefined);
  const [branchId, setBranchId] = useState<string | undefined>(undefined);
  const [doctorId, setDoctorId] = useState<string | undefined>(undefined);
  const [appointmentDate, setAppointmentDate] = useState<Date | undefined>(undefined);
  const resolvedDoctorId = doctorProfile?.id?.startsWith('virtual-doctor-') ? undefined : doctorProfile?.user_id;

  useEffect(() => {
    if (!open || !patientId) return;
    let cancelled = false;
    (async () => {
      const [{ data: prof }, { data: appt }] = await Promise.all([
        (supabase as any).from('profiles').select('full_name').eq('id', patientId).maybeSingle(),
        appointmentId
          ? (supabase as any).from('appointments').select('clinic_id, branch_id, doctor_id, appointment_date').eq('id', appointmentId).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      if (cancelled) return;
      setPatientName((prof as any)?.full_name ?? '');

      let relClinicId: string | undefined;
      let relBranchId: string | undefined;
      if (!passedClinicId && !(appt as any)?.clinic_id) {
        const { data: rel } = await (supabase as any)
          .from('clinic_patient_relationships')
          .select('clinic_id, branch_id')
          .eq('patient_id', patientId)
          .limit(1)
          .maybeSingle();
        relClinicId = (rel as any)?.clinic_id;
        relBranchId = (rel as any)?.branch_id;
      }

      const finalClinic = passedClinicId || (appt as any)?.clinic_id || relClinicId || doctorProfile?.clinic_id;
      const finalBranch = (appt as any)?.branch_id || relBranchId;
      const finalDoctor = (appt as any)?.doctor_id || resolvedDoctorId;

      setClinicId(finalClinic ?? undefined);
      setBranchId(finalBranch ?? undefined);
      setDoctorId(finalDoctor ?? undefined);
      if ((appt as any)?.appointment_date) {
        const d = new Date((appt as any).appointment_date);
        if (!isNaN(d.getTime())) setAppointmentDate(d);
      }
    })();
    return () => { cancelled = true; };
  }, [open, patientId, appointmentId, passedClinicId, doctorProfile?.clinic_id, resolvedDoctorId]);

  return (
    <QuickInvoiceSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCompleted();
          onClose();
        }
      }}
      clinicId={clinicId || ''}
      branchId={branchId ?? null}
      patientId={patientId}
      patientName={patientName}
      appointmentId={appointmentId}
      defaultDoctorId={doctorId || resolvedDoctorId}
      defaultInvoiceDate={appointmentDate}
      onInvoiceCreated={() => {
        onCompleted();
        onClose();
      }}
    />
  );
};

export default InvoiceStepModal;
