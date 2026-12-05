import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Progress } from '@/components/ui/progress';
import { ShieldCheck, Loader2, CheckCircle2, ArrowLeft, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { cleanupProgress, freedCleanupRows, visibleCleanupSnapshot, type CleanupSnapshot } from '@/lib/patientCleanupProgress';

export interface ConflictItem { rowIndex: number; id: string; incomingName: string; existingName: string; existingPatientId: string }

interface Props {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  clinicId: string;
  conflicts: ConflictItem[];
  /** Called with row indexes whose existing holder was archived (ID is now free). */
  onArchived: (rowIndexes: number[]) => void;
  /** Re-read the clinic's current patients when the list may be out of date. */
  onStale?: () => Promise<void> | void;
  onComplete?: () => Promise<void> | void;
}

const ERR: Record<string, string> = {
  no_phone_on_file: 'Your profile has no phone number for the code.',
  too_many_requests: 'Too many codes requested. Try again in 10 minutes.',
  send_failed: 'Could not send the code. Try again.',
  invalid_code: 'Wrong code.',
  code_expired: 'Code expired. Send a new one.',
  not_allowed: 'You are not allowed to do this.',
  wrong_password: 'Wrong password.',
  no_email: 'Your account has no email login; use the phone code instead.',
  not_signed_in: 'Your session expired. Sign in again and retry.',
  server_error: 'Server problem while checking. Try again in a minute.',
};

/** Secured area: admin verifies a one-time code, then archives many conflicting patients at once. */
export function BulkConflictCleanupDialog({ open, onOpenChange, clinicId, conflicts, onArchived, onStale, onComplete }: Props) {
  const [step, setStep] = useState<'select' | 'verify' | 'confirm' | 'processing' | 'done'>('select');
  const [checking, setChecking] = useState(true);
  const [finishedRefresh, setFinishedRefresh] = useState(false);
  const completing = useRef(false);
  const startLock = useRef(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [hint, setHint] = useState('');
  const [code, setCode] = useState('');
  const [session, setSession] = useState<{ id: string; until: number } | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [snapshot, setSnapshot] = useState<CleanupSnapshot | null>(null);
  const [pollError, setPollError] = useState('');
  const callbacks = useRef({ conflicts, onArchived, onComplete });
  callbacks.current = { conflicts, onArchived, onComplete };
  const applied = useRef(new Set<number>());
  const jobRef = useRef<string | null>(null);
  const pendingStart = useRef<string[] | null>(null);
  const progress = snapshot ? cleanupProgress(snapshot) : null;
  useEffect(() => {
    if (!open || !clinicId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setChecking(true); setStep('select'); setSnapshot(null); setPollError(''); setFinishedRefresh(false); completing.current = false; applied.current.clear();
    setSelected(new Set()); setSession(null); setRequestId(null); setPassword(''); setCode('');
    const poll = async () => {
      try {
        const requestedJob = jobRef.current;
        const { data, error } = await supabase.rpc('patient_cleanup_status', { _clinic_id: clinicId, _job_id: requestedJob ?? undefined });
        if (cancelled) return;
        if (startLock.current || requestedJob !== jobRef.current) {
          timer = setTimeout(poll, 2500); return;
        }
        if (error) throw error;
        const next = visibleCleanupSnapshot(data as unknown as CleanupSnapshot | null, jobRef.current);
        setChecking(false);
        setSnapshot(next); setPollError('');
        if (next) {
          jobRef.current = next.job.id;
          setStep(cleanupProgress(next).active ? 'processing' : 'done');
          const rows = freedCleanupRows(next, callbacks.current.conflicts).filter((r) => !applied.current.has(r));
          if (rows.length) { rows.forEach((r) => applied.current.add(r)); callbacks.current.onArchived(rows); }
          if (!cleanupProgress(next).active && !completing.current) {
            completing.current = true;
            try { await callbacks.current.onComplete?.(); if (!cancelled) setFinishedRefresh(true); }
            catch { completing.current = false; throw new Error('Refresh failed'); }
          }
          if (!cleanupProgress(next).active && completing.current) return;
        }
      } catch {
        if (!cancelled) { setChecking(false); setPollError('Progress is temporarily unavailable. Checking again…'); }
      }
      if (!cancelled) timer = setTimeout(poll, 2500);
    };
    void poll();
    return () => { cancelled = true; if (timer) clearTimeout(timer); };
  }, [open, clinicId]);
  const locked = busy || checking || step === 'processing' || (step === 'done' && !finishedRefresh);
  useEffect(() => {
    if (!open || !locked) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [open, locked]);
  const unlocked = !!session && session.until > Date.now();
  const allSelected = useMemo(() => conflicts.length > 0 && conflicts.every((c) => selected.has(c.rowIndex)), [conflicts, selected]);
  const [password, setPassword] = useState('');
  const call = async (body: Record<string, unknown>) => {
    try {
      const { data, error } = await supabase.functions.invoke('admin-action-otp', { body: { clinic_id: clinicId, ...body } });
      if (data) return data;
      const payload = await (error as any)?.context?.json?.().catch(() => null);
      return payload || { ok: false, error: 'server_error' };
    } catch { return { ok: false, error: 'server_error' }; }
  };
  const send = async () => {
    setBusy(true);
    const result = await call({ action: 'send' });
    setBusy(false);
    if (!result.ok) { toast.error(ERR[result.error] || 'Could not send code'); return; }
    setRequestId(result.request_id); setHint(result.phone_hint); toast.success(`Code sent to ${result.phone_hint}`);
  };
  const acceptVerification = (result: any) => {
    if (!result.ok) { toast.error(ERR[result.error] || 'Could not verify'); return; }
    setSession({ id: result.session_id, until: new Date(result.session_expires_at).getTime() });
    setStep('confirm'); toast.success('Identity verified');
  };
  const verify = async () => {
    setBusy(true); const result = await call({ action: 'verify', request_id: requestId, code });
    setBusy(false); acceptVerification(result);
  };
  const verifyPassword = async () => {
    setBusy(true); const result = await call({ action: 'password', password });
    setBusy(false); setPassword(''); acceptVerification(result);
  };
  const archive = async () => {
    const items = conflicts.filter((c) => selected.has(c.rowIndex));
    if (!items.length || !session || !unlocked || startLock.current) return;
    startLock.current = true; setStep('processing'); setBusy(true); setPollError('');
    pendingStart.current = items.map((c) => c.existingPatientId);
    try {
      const { data, error } = await supabase.rpc('start_patient_cleanup', {
        _clinic_id: clinicId, _patient_ids: pendingStart.current, _otp_session: session.id,
      });
      if (error) throw error;
      jobRef.current = data; applied.current.clear();
      setSnapshot({ job: { id: data, status: 'queued', total: new Set(pendingStart.current).size }, items: [] });
      toast.success('Cleanup started — please wait for completion');
    } catch (error) {
      setStep('confirm'); toast.error((error as any)?.message || 'Could not start cleanup.');
      await onStale?.();
    } finally { setBusy(false); startLock.current = false; }
  };
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!locked) { if (!value) jobRef.current = null; onOpenChange(value); } }}>
      <DialogContent className="max-w-3xl" closeButtonClassName={locked ? 'hidden' : undefined}
        onEscapeKeyDown={(event) => { if (locked) event.preventDefault(); }}
        onPointerDownOutside={(event) => { if (locked) event.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> Patient cleanup</DialogTitle>
          <DialogDescription>Archive incorrect clinic records while keeping their files and history safe.</DialogDescription>
        </DialogHeader>
        <ol className="grid grid-cols-5 gap-2 text-body-xs border-b border-border pb-4" aria-label="Cleanup steps">
          {(['select', 'verify', 'confirm', 'processing', 'done'] as const).map((value, index) => (
            <li key={value} aria-current={step === value ? 'step' : undefined} className={step === value ? 'text-primary font-semibold' : 'text-muted-foreground'}>
              {index + 1}. {['Select', 'Verify', 'Confirm', 'Process', 'Finish'][index]}
            </li>
          ))}
        </ol>
        {checking ? <p role="status" className="flex items-center gap-2"><Loader2 className="h-5 w-5 animate-spin" /> Checking for ongoing cleanup…</p> : step === 'select' ? (
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-body-sm">
              <Checkbox checked={allSelected} onCheckedChange={(value) => setSelected(value ? new Set(conflicts.map((c) => c.rowIndex)) : new Set())} />Select all ({conflicts.length})
            </label>
            <div className="max-h-[45vh] overflow-auto border border-border rounded-md divide-y divide-border">
              {conflicts.map((c) => <label key={c.rowIndex} className="flex items-start gap-3 p-3 text-body-sm">
                <Checkbox checked={selected.has(c.rowIndex)} onCheckedChange={(value) => setSelected((current) => { const next = new Set(current); value ? next.add(c.rowIndex) : next.delete(c.rowIndex); return next; })} />
                <div className="min-w-0 break-words"><p className="font-mono text-primary">{c.id}</p><p>Existing: <b>{c.existingName}</b></p><p className="text-muted-foreground">Sheet: {c.incomingName}</p></div>
              </label>)}
              {!conflicts.length && <p className="p-4 text-muted-foreground">No ID conflicts left.</p>}
            </div>
          </div>
        ) : step === 'verify' ? (
          <div className="space-y-4">
            <div className="space-y-2"><p className="font-medium text-body-sm">Your login password</p>
              <Input aria-label="Login password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && password && !busy) void verifyPassword(); }} />
              <Button onClick={verifyPassword} disabled={busy || !password}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Verify password</Button>
            </div>
            <div className="space-y-2 border-t border-border pt-4"><p className="font-medium text-body-sm">Or use a one-time phone code</p>
              {!requestId ? <Button variant="outline" onClick={send} disabled={busy}>Send code</Button> : <div className="flex flex-wrap gap-2">
                <Input aria-label="Verification code" value={code} onChange={(e) => setCode(e.target.value)} placeholder={`Code sent to ${hint}`} inputMode="numeric" className="sm:max-w-56" />
                <Button onClick={verify} disabled={busy || code.length < 4}>Verify code</Button><Button variant="ghost" onClick={send} disabled={busy}>Resend</Button>
              </div>}
            </div>
          </div>
        ) : step === 'confirm' ? (
          <div className="space-y-3">
            <h3 className="font-semibold">Archive {selected.size} selected record(s)?</h3>
            <p className="text-body-sm text-muted-foreground">Their clinic records and uploaded files are retained in the archive. Only successfully archived IDs will be released. This action is logged.</p>
            <div className="max-h-48 overflow-auto divide-y divide-border">{conflicts.filter((c) => selected.has(c.rowIndex)).map((c) => <p key={c.rowIndex} className="py-2 text-body-sm break-words">{c.id} · {c.existingName} → {c.incomingName}</p>)}</div>
            {!unlocked && <p role="alert" className="text-destructive">Verification expired. Go back and verify again.</p>}
          </div>
        ) : (
          <div className="py-6 space-y-4 text-center" role="status" aria-live="polite" aria-busy={step === 'processing'}>
            {step === 'processing' ? <Loader2 className="h-10 w-10 mx-auto animate-spin text-primary" /> : <CheckCircle2 className="h-10 w-10 mx-auto text-primary" />}
            <h3 className="font-semibold text-heading-sm">{step === 'processing' ? 'Archiving patients… Please wait' : progress?.failed ? 'Cleanup completed with exceptions' : 'Cleanup complete'}</h3>
            <Progress value={progress?.percent ?? 0} />
            <p className="text-body-sm">{progress?.done ?? 0} of {progress?.total ?? selected.size} processed · {Math.round(progress?.percent ?? 0)}%</p>
            <p className="text-body-sm text-muted-foreground">{step === 'processing' ? 'Please keep this window open. Import will be available after cleanup finishes.' : `${progress?.archived ?? 0} archived${progress?.failed ? ` · ${progress.failed} not archived` : ''}`}</p>
            {step === 'done' && !finishedRefresh && <p>Refreshing clinic records…</p>}
            {progress && progress.failed > 0 && <div className="max-h-32 overflow-auto text-body-xs text-destructive text-left">{snapshot?.items.filter((i) => i.status === 'failed').map((i) => <p key={i.subject_id}>{i.freed_id}: {i.error}</p>)}</div>}
          </div>
        )}
        {pollError && <p role="alert" className="text-body-sm text-destructive">{pollError}</p>}
        <DialogFooter className="gap-2">
          {step === 'select' && <><Button variant="outline" disabled={locked} onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={locked || !selected.size || !!pollError} onClick={() => setStep('verify')}>Next <ArrowRight className="ml-2 h-4 w-4" /></Button></>}
          {(step === 'verify' || step === 'confirm') && <Button variant="outline" disabled={locked} onClick={() => setStep(step === 'verify' ? 'select' : 'verify')}><ArrowLeft className="mr-2 h-4 w-4" />Back</Button>}
          {step === 'confirm' && <Button variant="destructive" disabled={locked || !unlocked || !selected.size} onClick={archive}>Confirm and start cleanup</Button>}
          {step === 'done' && <Button disabled={locked || !!pollError} onClick={() => { jobRef.current = null; onOpenChange(false); }}>Next — continue import <ArrowRight className="ml-2 h-4 w-4" /></Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
