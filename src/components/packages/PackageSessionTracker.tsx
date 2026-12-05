import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';

interface Props {
  packageId: string;
  name: string;
  used: number;
  total: number;
  validUntil?: string | null;
}

type Row = { n: number; date: string | null; service: string | null; by: string | null; therapist?: string | null; status: 'Completed' | 'Redeemed' | 'Pending' };

const statusClass: Record<Row['status'], string> = {
  Completed: 'bg-scoring-excellent/10 text-scoring-excellent border-scoring-excellent/30',
  Redeemed: 'bg-primary/10 text-primary border-primary/30',
  Pending: 'bg-muted text-muted-foreground border-border',
};

export function PackageSessionTracker({ packageId, name, used, total, validUntil }: Props) {
  const [open, setOpen] = useState(false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['package-session-tracker', packageId],
    enabled: open,
    queryFn: async (): Promise<Row[]> => {
      const { data: usage } = await supabase
        .from('package_session_usage')
        .select('session_number, session_date, created_at, procedure_name, performed_by, status, appointment_id')
        .eq('patient_package_id', packageId)
        .order('session_number', { ascending: true });
      const list = (usage || []).filter((u: any) => !['cancelled', 'reversed'].includes(u.status || ''));
      const apptIds = Array.from(new Set(list.map((u: any) => u.appointment_id).filter(Boolean)));
      const { data: appts } = apptIds.length
        ? await supabase.from('appointments').select('id, status, therapist_id, doctor_id').in('id', apptIds)
        : { data: [] as any[] };
      const apptMap = new Map((appts || []).map((a: any) => [a.id, a]));
      const userIds = Array.from(new Set([
        ...list.map((u: any) => u.performed_by),
        ...(appts || []).flatMap((a: any) => [a.therapist_id, a.doctor_id]),
      ].filter(Boolean)));
      const { data: profs } = userIds.length
        ? await supabase.from('profiles').select('id, full_name, email').in('id', userIds)
        : { data: [] as any[] };
      const names = new Map((profs || []).map((p: any) => [p.id, p.full_name || p.email?.split('@')[0]]));
      const done: Row[] = list.map((u: any, i: number) => {
        const a: any = u.appointment_id ? apptMap.get(u.appointment_id) : null;
        const completed = a ? ['completed', 'checked_out', 'paid'].includes(a.status) : u.status === 'completed';
        const therapistId = a?.therapist_id || a?.doctor_id || null;
        return {
          n: u.session_number || i + 1,
          date: u.session_date || u.created_at,
          service: u.procedure_name,
          by: names.get(u.performed_by) || null,
          therapist: therapistId ? names.get(therapistId) || null : null,
          status: completed ? 'Completed' : 'Redeemed',
        };
      });
      const count = Math.max(total, done.length);
      for (let n = done.length + 1; n <= count; n++) done.push({ n, date: null, service: null, by: null, status: 'Pending' });
      return done;
    },
  });

  const progress = total > 0 ? Math.round((used / total) * 100) : 0;
  const remaining = Math.max(total - used, 0);

  return (
    <div className="space-y-1 px-1">
      <button type="button" onClick={() => setOpen((o) => !o)} className="w-full text-left space-y-1">
        <div className="flex justify-between text-xs gap-2">
          <span className="font-medium truncate flex items-center gap-1">
            {open ? <ChevronDown className="h-3 w-3 shrink-0" /> : <ChevronRight className="h-3 w-3 shrink-0" />}
            {name}
          </span>
          <span className="text-muted-foreground shrink-0">{used}/{total}</span>
        </div>
        <Progress value={progress} className="h-1.5" />
        <div className="flex justify-between text-[11px] text-muted-foreground">
          <span>{used} used · {remaining} left</span>
          {validUntil && <span>Valid till {format(new Date(validUntil), 'dd MMM yyyy')}</span>}
        </div>
      </button>

      {open && (
        <div className="mt-2 rounded-md border border-border divide-y divide-border">
          {isLoading ? (
            <p className="text-xs text-muted-foreground p-2">Loading sessions…</p>
          ) : rows.map((r) => (
            <div key={r.n} className="p-2 text-xs flex items-start gap-2">
              <span className="font-medium w-6 shrink-0 text-muted-foreground">#{r.n}</span>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{r.service || '—'}</div>
                <div className="text-muted-foreground">
                  {r.date ? format(new Date(r.date), 'dd MMM yyyy') : 'Not yet taken'}
                  {r.by ? ` · redeemed by ${r.by}` : ''}
                </div>
                {r.status !== 'Pending' && (
                  <div className="text-muted-foreground">
                    Therapist: <span className="text-foreground font-medium">{r.therapist || 'Not assigned'}</span>
                  </div>
                )}
              </div>
              <Badge variant="outline" className={`shrink-0 text-[10px] ${statusClass[r.status]}`}>{r.status}</Badge>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
