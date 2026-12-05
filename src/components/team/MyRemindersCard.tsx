import { useCallback, useEffect, useState } from 'react';
import { BellRing, Check, Clock, User } from 'lucide-react';
import { format, isToday } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface Reminder { id: string; title: string; notes: string | null; remind_at: string; patient_id: string | null; }

/** Reminders assigned to me, shown on dashboards and calendars (not only in the header bell). */
export function MyRemindersCard({
  patientPath = (id: string) => `/staff/patients/${id}`,
  allPath = '/chat-hub',
  compact = false,
}: { patientPath?: (id: string) => string; allPath?: string | null; compact?: boolean }) {
  const navigate = useNavigate();
  const [uid, setUid] = useState<string | null>(null);
  const [items, setItems] = useState<Reminder[]>([]);

  const load = useCallback(async (userId: string) => {
    const { data } = await (supabase as any).from('staff_reminders')
      .select('id,title,notes,remind_at,patient_id')
      .eq('assigned_to', userId).eq('status', 'pending').order('remind_at').limit(20);
    setItems((data ?? []) as Reminder[]);
  }, []);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => { if (data.user) { setUid(data.user.id); load(data.user.id); } }); }, [load]);
  useEffect(() => {
    if (!uid) return;
    const ch = supabase.channel(`my-reminders-${uid}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_reminders', filter: `assigned_to=eq.${uid}` }, () => load(uid))
      .subscribe();
    const t = setInterval(() => load(uid), 60_000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
  }, [uid, load]);

  const update = async (id: string, patch: Record<string, unknown>) => {
    const { error } = await (supabase as any).from('staff_reminders').update(patch).eq('id', id).eq('assigned_to', uid);
    if (error) toast.error('Could not update reminder'); else if (uid) load(uid);
  };

  const now = Date.now();
  const shown = compact ? items.filter((r) => new Date(r.remind_at).getTime() <= now || isToday(new Date(r.remind_at))) : items;
  if (compact && shown.length === 0) return null;
  const dueCount = items.filter((r) => new Date(r.remind_at).getTime() <= now).length;

  return (
    <Card>
      <CardHeader className="py-3 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-sm flex items-center gap-2">
          <BellRing className="h-4 w-4 text-primary" /> My reminders
          {dueCount > 0 && <Badge variant="destructive">{dueCount} due</Badge>}
        </CardTitle>
        {allPath && <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(allPath)}>See all</Button>}
      </CardHeader>
      <CardContent className="pt-0">
        {shown.length === 0 && <p className="text-sm text-muted-foreground">No pending reminders.</p>}
        <div className={compact ? 'flex gap-2 overflow-x-auto pb-1' : 'divide-y divide-border'}>
          {shown.map((r) => {
            const due = new Date(r.remind_at).getTime() <= now;
            return (
              <div key={r.id} className={compact ? 'min-w-[240px] rounded-md border border-border p-2' : 'py-2'}>
                <p className={`text-sm ${due ? 'font-semibold text-destructive' : ''}`}>{r.title}</p>
                <p className="text-xs text-muted-foreground">{format(new Date(r.remind_at), 'dd MMM, h:mm a')}{r.notes ? ` · ${r.notes}` : ''}</p>
                <div className="flex gap-1 mt-1">
                  <Button size="sm" variant="outline" className="h-7" onClick={() => update(r.id, { status: 'done', completed_at: new Date().toISOString() })}><Check className="h-3 w-3 mr-1" />Done</Button>
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => update(r.id, { remind_at: new Date(Date.now() + 15 * 60_000).toISOString() })}><Clock className="h-3 w-3 mr-1" />15 min</Button>
                  {r.patient_id && <Button size="sm" variant="ghost" className="h-7" onClick={() => navigate(patientPath(r.patient_id!))}><User className="h-3 w-3 mr-1" />Patient</Button>}
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
