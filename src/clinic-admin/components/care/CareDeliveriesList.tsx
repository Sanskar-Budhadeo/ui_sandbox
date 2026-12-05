import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { careStepLabel } from '@/lib/careMessages';

const db = supabase as any;
export const careStatusLabel = (s: string) => (s === 'accepted' ? 'sent' : s === 'unknown' ? 'not confirmed' : s);

/** Pre/post-care WhatsApp messages for one visit, or for a whole clinic when no visit is given. */
export function CareDeliveriesList({ clinicId, appointmentId, limit = 50 }: { clinicId?: string; appointmentId?: string; limit?: number }) {
  const { data = [], isLoading } = useQuery({
    queryKey: ['care-deliveries', clinicId, appointmentId],
    enabled: !!(clinicId || appointmentId),
    queryFn: async () => {
      let q = db.from('care_message_deliveries').select('id,phase,offset_days,due_at,status,error_message,message,patient:profiles!care_message_deliveries_patient_id_fkey(full_name),procedure:clinic_procedures(procedure_name)').order('due_at', { ascending: !!appointmentId }).limit(limit);
      if (appointmentId) q = q.eq('appointment_id', appointmentId);
      if (clinicId) q = q.eq('clinic_id', clinicId);
      let { data, error } = await q;
      if (error) { // profile relation may be absent; retry without names
        let r = db.from('care_message_deliveries').select('id,phase,offset_days,due_at,status,error_message,message').order('due_at', { ascending: !!appointmentId }).limit(limit);
        if (appointmentId) r = r.eq('appointment_id', appointmentId);
        if (clinicId) r = r.eq('clinic_id', clinicId);
        ({ data, error } = await r);
        if (error) throw error;
      }
      return data ?? [];
    },
  });
  if (isLoading) return <p className="text-body-xs text-muted-foreground">Loading…</p>;
  if (!data.length) return <p className="text-body-xs text-muted-foreground">No pre/post-care messages for this {appointmentId ? 'visit' : 'clinic'} yet.</p>;
  return (
    <ul className="space-y-1.5">
      {data.map((d: any) => (
        <li key={d.id} className="text-body-xs space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={d.status === 'accepted' ? 'secondary' : d.status === 'scheduled' ? 'outline' : 'destructive'}>{careStatusLabel(d.status)}</Badge>
            <span className="font-medium">{careStepLabel(d.phase, d.offset_days)}</span>
            {!appointmentId && d.patient?.full_name && <span>{d.patient.full_name}</span>}
            {!appointmentId && d.procedure?.procedure_name && <span className="text-muted-foreground">· {d.procedure.procedure_name}</span>}
            <span className="text-muted-foreground">{new Date(d.due_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
          </div>
          {d.error_message && <p className="text-muted-foreground">{d.error_message}</p>}
        </li>
      ))}
    </ul>
  );
}
