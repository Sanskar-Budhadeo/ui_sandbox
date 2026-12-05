import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, ClipboardList } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

type IntakeRow = { appointment_id: string; status: string; whatsapp_sent_at: string | null };

// Collects card requests for ~40ms and fetches them in one query, so a full calendar costs one request.
let pending = new Map<string, ((row: IntakeRow | null) => void)[]>();
let timer: ReturnType<typeof setTimeout> | null = null;
function loadIntake(appointmentId: string): Promise<IntakeRow | null> {
  return new Promise(resolve => {
    pending.set(appointmentId, [...(pending.get(appointmentId) || []), resolve]);
    if (timer) return;
    timer = setTimeout(async () => {
      const batch = pending; pending = new Map(); timer = null;
      const ids = [...batch.keys()];
      const { data } = await supabase.from('pre_visit_questionnaires')
        .select('appointment_id,status,whatsapp_sent_at').in('appointment_id', ids);
      const byId = new Map<string, IntakeRow>();
      for (const r of (data || []) as IntakeRow[]) {
        const prev = byId.get(r.appointment_id);
        if (!prev || r.status === 'submitted') byId.set(r.appointment_id, r);
      }
      batch.forEach((cbs, id) => cbs.forEach(cb => cb(byId.get(id) || null)));
    }, 40);
  });
}

/** Small calendar chip: intake link sent on WhatsApp / form filled. Hidden when no intake exists. */
export function IntakeStatusBadge({ appointmentId }: { appointmentId: string }) {
  const { data } = useQuery({
    queryKey: ['intake-status', appointmentId],
    queryFn: () => loadIntake(appointmentId),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  if (!data) return null;
  const filled = data.status === 'submitted';
  if (!filled && !data.whatsapp_sent_at) return null;
  const Icon = filled ? ClipboardCheck : ClipboardList;
  return (
    <span
      title={filled ? 'Intake form filled' : 'Intake link sent on WhatsApp'}
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full px-1.5 h-3.5 text-[8px] font-medium border shrink-0',
        filled ? 'bg-scoring-excellent/15 text-scoring-excellent border-scoring-excellent/30' : 'bg-muted text-muted-foreground border-border',
      )}
    >
      <Icon className="h-2.5 w-2.5" /> {filled ? 'Intake' : 'Intake sent'}
    </span>
  );
}
