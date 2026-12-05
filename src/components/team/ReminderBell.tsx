import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Check, Clock } from 'lucide-react';
import { format } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { toast } from 'sonner';
import { playReminderDueSound, showDesktopNotification } from '@/lib/audioNotifications';

interface Reminder { id: string; title: string; notes: string | null; remind_at: string; status: string; patient_id: string | null; }

/** Header bell: my pending reminders, with a popup when one becomes due. */
export function ReminderBell({ chatPath = '/chat-hub' }: { chatPath?: string }) {
  const navigate = useNavigate();
  const [items, setItems] = useState<Reminder[]>([]);
  const [uid, setUid] = useState<string | null>(null);
  const announced = useRef(new Set<string>());

  const load = useCallback(async (userId: string) => {
    const { data } = await (supabase as any).from('staff_reminders').select('id,title,notes,remind_at,status,patient_id')
      .eq('assigned_to', userId).eq('status', 'pending').order('remind_at').limit(50);
    setItems((data ?? []) as Reminder[]);
  }, []);

  useEffect(() => { supabase.auth.getUser().then(({ data }) => { if (data.user) { setUid(data.user.id); load(data.user.id); } }); }, [load]);

  useEffect(() => {
    if (!uid) return;
    const ch = supabase.channel(`reminders-${uid}-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'staff_reminders', filter: `assigned_to=eq.${uid}` }, () => load(uid))
      .subscribe();
    const t = setInterval(() => load(uid), 60_000);
    return () => { supabase.removeChannel(ch); clearInterval(t); };
  }, [uid, load]);

  // Pop a toast and play chime once per reminder when it becomes due.
  useEffect(() => {
    const check = () => {
      const now = Date.now();
      for (const r of items) {
        if (new Date(r.remind_at).getTime() <= now && !announced.current.has(r.id)) {
          announced.current.add(r.id);
          playReminderDueSound();
          showDesktopNotification({
            title: `⏰ Task Due: ${r.title}`,
            body: r.notes || `Scheduled for ${format(new Date(r.remind_at), 'h:mm a')}`,
            tag: `reminder-${r.id}`,
            onClick: () => navigate(chatPath),
          });
          toast(r.title, { description: r.notes || `Due ${format(new Date(r.remind_at), 'dd MMM, h:mm a')}`, duration: 20000,
            action: { label: 'Done', onClick: () => update(r.id, { status: 'done', completed_at: new Date().toISOString() }) } });
        }
      }
    };
    check(); const t = setInterval(check, 30_000); return () => clearInterval(t);
  }, [items, chatPath, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  const update = async (id: string, patch: Record<string, unknown>) => {
    const { error } = await (supabase as any).from('staff_reminders').update(patch).eq('id', id);
    if (error) toast.error('Could not update reminder'); else if (uid) load(uid);
  };
  const due = items.filter((r) => new Date(r.remind_at).getTime() <= Date.now()).length;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9" aria-label="My reminders">
          <BellRing className="h-4 w-4" />
          {due > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] leading-4">{due}</span>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-border">
          <span className="text-sm font-medium">My reminders</span>
          <Button variant="link" size="sm" className="h-auto p-0" onClick={() => navigate(`${chatPath}?tab=reminders`)}>Open all</Button>
        </div>
        <div className="max-h-80 overflow-auto">
          {items.length === 0 && <p className="p-4 text-sm text-muted-foreground">No pending reminders.</p>}
          {items.map((r) => {
            const isDue = new Date(r.remind_at).getTime() <= Date.now();
            return (
              <div key={r.id} className="px-3 py-2 border-b border-border/60 last:border-0">
                <p className={`text-sm ${isDue ? 'font-semibold text-destructive' : ''}`}>{r.title}</p>
                <p className="text-xs text-muted-foreground">{format(new Date(r.remind_at), 'dd MMM, h:mm a')}{r.notes ? ` · ${r.notes}` : ''}</p>
                <div className="flex gap-1 mt-1">
                  <Button size="sm" variant="outline" className="h-7" onClick={() => update(r.id, { status: 'done', completed_at: new Date().toISOString() })}><Check className="h-3 w-3 mr-1" />Done</Button>
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => { announced.current.delete(r.id); update(r.id, { remind_at: new Date(Date.now() + 15 * 60_000).toISOString() }); }}><Clock className="h-3 w-3 mr-1" />15 min</Button>
                  {r.patient_id && <Button size="sm" variant="ghost" className="h-7" onClick={() => navigate(`/staff/patients/${r.patient_id}`)}>Patient</Button>}
                </div>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
