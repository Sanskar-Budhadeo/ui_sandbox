import React, { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { AddConsumablesDialog } from '@/components/calendar/AddConsumablesDialog';
import type { SchedulerAppointment } from '@/components/calendar/types';
import type { StepModalProps } from '@/lib/visitWorkflowStepRegistry';

/**
 * Step-modal wrapper that opens the same "Add Product Consumption" dialog the
 * calendar uses, instead of iframing the Patient Billing page.
 *
 * We fetch the minimum fields AddConsumablesDialog reads off SchedulerAppointment
 * (id, patientName, serviceName, providerName, resourceName, branchId).
 */
const ConsumableStepModal: React.FC<StepModalProps> = ({
  open, onClose, patientId, appointmentId, onCompleted,
}) => {
  const [appt, setAppt] = useState<SchedulerAppointment | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!open || !appointmentId) return;
    (async () => {
      const { data } = await (supabase as any)
        .from('appointments')
        .select(`
          id, branch_id, resource_id, appointment_type, appointment_date, duration_minutes,
          patient:profiles!appointments_patient_id_fkey(id, full_name, phone),
          doctor:doctor_profiles!appointments_doctor_id_fkey(id, full_name)
        `)
        .eq('id', appointmentId)
        .maybeSingle();


      if (cancelled) return;

      const d: any = data;
      let resourceName: string | undefined;
      if (d?.resource_id) {
        const { data: room } = await supabase
          .from('clinic_resources')
          .select('name')
          .eq('id', d.resource_id)
          .maybeSingle();
        resourceName = (room as any)?.name ?? undefined;
      }


      const start = d?.appointment_date ? new Date(d.appointment_date) : new Date();
      const end = new Date(start.getTime() + ((d?.duration_minutes ?? 30) * 60_000));

      const stub: Partial<SchedulerAppointment> = {
        id: appointmentId,
        patientId,
        patientName: d?.patient?.full_name ?? '',
        patientPhone: d?.patient?.phone ?? undefined,
        serviceType: d?.appointment_type ?? '',
        serviceName: d?.appointment_type ?? 'Service',
        providerId: d?.doctor?.id ?? '',
        providerName: d?.doctor?.full_name ?? '',
        resourceId: d?.resource_id ?? undefined,
        resourceName,
        branchId: d?.branch_id ?? undefined,
        startTime: start,
        endTime: end,
        durationMinutes: d?.duration_minutes ?? 30,
        status: 'scheduled' as any,
        paymentStatus: 'pending' as any,
        hasSpecialNotes: false,
        consultationType: 'new',
      };

      setAppt(stub as SchedulerAppointment);
    })();
    return () => { cancelled = true; };
  }, [open, appointmentId, patientId]);

  if (!appt) return null;

  return (
    <AddConsumablesDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          onCompleted();
          onClose();
        }
      }}
      appointment={appt}
      branchId={appt.branchId}
      onChanged={onCompleted}
    />
  );
};

export default ConsumableStepModal;
