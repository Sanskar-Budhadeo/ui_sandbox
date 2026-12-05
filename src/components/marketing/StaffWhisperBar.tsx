import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Pill, CalendarClock, Check, Sparkles, Loader2, Send, Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { invokeWhatsApp } from '@/lib/invokeWhatsApp';
import { useLocation, useNavigate } from 'react-router-dom';
import { patientProfileBase } from '@/lib/patientProfilePath';

type Task = { id: string; kind: string; patient_id: string | null; expected_at: string | null; details: string | null };
type Appt = { appointment_date: string; status: string };
type Draft = { draft_id: string; text: string; source_message_id: string };

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Patient glance + suggested replies for staff. Suggestions only fill the reply box; staff still press send. */
export function StaffWhisperBar({ clinicId, conversationId, latestMessageId, latestIsInbound = false, staffOwned = false, busy = false, onInsert, onApprove }: {
  clinicId: string; conversationId: string; latestMessageId?: string; latestIsInbound?: boolean;
  staffOwned?: boolean; busy?: boolean; onInsert: (t: string) => void; onApprove?: (draftId: string) => Promise<boolean>;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [next, setNext] = useState<Appt | null>(null);
  const [last, setLast] = useState<Appt | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftError, setDraftError] = useState('');
  const requestVersion = useRef(0);
  const scope = `${clinicId}:${conversationId}:${latestMessageId || ''}`;
  const currentScope = useRef(scope);
  currentScope.current = scope;

  const generateDraft = async () => {
    const version = ++requestVersion.current;
    const requestedScope = scope;
    setDraftBusy(true); setDraftError(''); setDraft(null);
    try {
      const { data, error } = await invokeWhatsApp('clinic-whatsapp-bot', { body: { action: 'reply_draft', clinic_id: clinicId, conversation_id: conversationId } });
      if (error) throw error;
      if (version !== requestVersion.current || currentScope.current !== requestedScope) return;
      if (!data?.draft_id || data.source_message_id !== latestMessageId) throw new Error('Conversation changed. Generate a fresh reply.');
      setDraft(data);
    } catch (error) {
      if (version === requestVersion.current && currentScope.current === requestedScope) setDraftError(error instanceof Error ? error.message : 'Reply unavailable');
    } finally {
      if (version === requestVersion.current && currentScope.current === requestedScope) setDraftBusy(false);
    }
  };

  useEffect(() => {
    requestVersion.current++; setDraft(null); setDraftBusy(false); setDraftError('');
    // Refresh suggestions only for a new patient message while a human owns this chat.
    if (!staffOwned || !latestIsInbound || !latestMessageId) return;
    const timer = setTimeout(() => { void generateDraft(); }, 1000);
    return () => { clearTimeout(timer); requestVersion.current++; };
  }, [scope, staffOwned, latestIsInbound]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let stale = false;
    setNext(null); setLast(null); setTasks([]);
    (async () => {
      const { data: conv } = await supabase.from('clinic_bot_conversations').select('patient_id').eq('id', conversationId).eq('clinic_id', clinicId).maybeSingle();
      const now = new Date().toISOString();
      const pid = (conv as { patient_id?: string | null } | null)?.patient_id;
      const [t, n, l] = await Promise.all([
        supabase.from('bot_staff_tasks').select('id,kind,patient_id,expected_at,details').eq('clinic_id', clinicId).eq('conversation_id', conversationId).eq('status', 'open').order('created_at', { ascending: false }).limit(3),
        pid ? supabase.from('appointments').select('appointment_date,status').eq('clinic_id', clinicId).eq('patient_id', pid).gte('appointment_date', now).not('status', 'in', '(cancelled,no_show)').order('appointment_date').limit(1).maybeSingle() : Promise.resolve({ data: null }),
        pid ? supabase.from('appointments').select('appointment_date,status').eq('clinic_id', clinicId).eq('patient_id', pid).lt('appointment_date', now).eq('status', 'completed').order('appointment_date', { ascending: false }).limit(1).maybeSingle() : Promise.resolve({ data: null }),
      ]);
      if (stale) return;
      setTasks((t.data as Task[]) ?? []); setNext(n.data as Appt | null); setLast(l.data as Appt | null);
    })();
    return () => { stale = true; };
  }, [clinicId, conversationId, latestMessageId]);

  const done = async (id: string) => {
    const { error } = await supabase.from('bot_staff_tasks').update({ status: 'done', done_at: new Date().toISOString() }).eq('id', id).eq('clinic_id', clinicId);
    if (!error) setTasks((ts) => ts.filter((x) => x.id !== id));
  };

  const suggestions = [
    tasks.some(t => t.kind === 'medicine_pickup') ? 'Your medicine collection request is with our team. They will confirm when it is ready.' : null,
    next ? `Your appointment is on ${fmt(next.appointment_date)}. See you then!` : null,
    'Thank you for your message. Our team will get back to you shortly.',
  ].filter(Boolean) as string[];

  return (
    <div className="shrink-0 px-3 py-1.5 border-t border-border bg-muted/60 text-[11px] space-y-1">
      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
        <span className="flex items-center gap-1"><CalendarClock className="h-3 w-3" />Next: {next ? fmt(next.appointment_date) : 'none'}</span>
        <span>Last visit: {last ? fmt(last.appointment_date) : 'none'}</span>
      </div>
      {tasks.map((t) => (
        <div key={t.id} className="flex items-center gap-2 rounded-md bg-accent px-2 py-1 text-accent-foreground">
          <Pill className="h-3 w-3" />
          <span className="min-w-0 flex-1 break-words">{t.kind === 'prescription_refill' ? 'Refill · doctor review pending' : `Medicine pickup${t.expected_at ? ` · ${t.expected_at}` : ''}`}</span>
          {t.kind !== 'prescription_refill' && <Button type="button" size="sm" variant="ghost" onClick={() => done(t.id)} className="h-6 gap-1 px-1 text-xs"><Check className="h-3 w-3" />Ready</Button>}
          {t.kind === 'prescription_refill' && t.patient_id && <Button size="sm" variant="outline" className="h-6 px-2 text-xs" onClick={() => navigate(`${patientProfileBase(pathname)}/${t.patient_id}?tab=prescriptions`)}>View refill</Button>}
        </div>
      ))}
      <div className="flex gap-1.5 overflow-x-auto">
        {suggestions.map((s) => (
          <Button key={s} type="button" variant="outline" size="sm" title={s} onClick={() => onInsert(s)} className="h-6 shrink-0 px-2 text-xs">{s.length > 48 ? s.slice(0, 46) + '…' : s}</Button>
        ))}
      </div>
      {latestIsInbound && <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" className="h-7 gap-1 px-1 text-xs" disabled={draftBusy || busy} onClick={() => void generateDraft()}>
          {draftBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}Draft reply
        </Button>
        {draftError && <span role="alert" className="min-w-0 break-words text-destructive">{draftError}</span>}
      </div>}
      {draft && draft.source_message_id === latestMessageId && <div className="space-y-2 border-t border-border pt-2">
        <p className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words text-sm">{draft.text}</p>
        <div className="flex flex-wrap gap-1">
          {onApprove && <Button size="sm" className="h-7 gap-1 text-xs" disabled={busy || draftBusy} onClick={async () => {
            const id = draft.draft_id; setDraftBusy(true);
            try { if (await onApprove(id)) setDraft(null); } finally { setDraftBusy(false); }
          }}><Send className="h-3 w-3" />Approve &amp; send</Button>}
          <Button size="sm" variant="outline" className="h-7 gap-1 text-xs" disabled={busy} onClick={() => { onInsert(draft.text); setDraft(null); }}><Pencil className="h-3 w-3" />Edit reply</Button>
          <Button size="icon" variant="ghost" className="h-7 w-7" title="Dismiss draft" aria-label="Dismiss draft" onClick={() => setDraft(null)}><X className="h-3 w-3" /></Button>
        </div>
      </div>}
    </div>
  );
}
