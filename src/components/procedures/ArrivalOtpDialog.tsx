import React, { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Send, ShieldCheck, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { RecaptchaVerifier, signInWithPhoneNumber, signOut, ConfirmationResult } from 'firebase/auth';
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase';

export interface ArrivalOtpRequest {
  referenceId: string;
  patientId: string;
  patientName?: string;
  procedureName?: string;
  when?: string;
  location?: string;
}

interface Props {
  request: ArrivalOtpRequest | null;
  onVerified: () => void;
  onCancel: () => void;
}

/**
 * Before a procedure / package session starts: sends the patient the date,
 * time and place plus a one-time code; the session starts only after the code
 * the patient reads out is entered here and checked by the server.
 */
export function ArrivalOtpDialog({ request, onVerified, onCancel }: Props) {
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const confirmRef = React.useRef<ConfirmationResult | null>(null);
  const verifierRef = React.useRef<RecaptchaVerifier | null>(null);
  const useFirebase = isFirebaseConfigured && !!getFirebaseAuth();
  useEffect(() => () => { try { verifierRef.current?.clear(); } catch { /* noop */ } verifierRef.current = null; }, [request?.referenceId]);

  useEffect(() => { setOtp(''); setSentTo(null); setCooldown(0); }, [request?.referenceId]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const call = async (action: 'send' | 'verify' | 'prepare' | 'firebase_verify', extra: Record<string, unknown> = {}) => {
    const { data, error } = await supabase.functions.invoke('procedure-arrival-otp', {
      body: {
        action,
        reference_id: request!.referenceId,
        patient_id: request!.patientId,
        procedure_name: request!.procedureName,
        when: request!.when,
        location: request!.location,
        otp,
        ...extra,
      },
    });
    const msg = (data as any)?.error || (error ? await (error as any)?.context?.json?.().then((j: any) => j?.error).catch(() => null) || error.message : null);
    if (msg) throw new Error(msg);
    return data as any;
  };

  const send = async () => {
    setSending(true);
    try {
      if (useFirebase) {
        const d = await call('prepare');
        const auth = getFirebaseAuth()!;
        if (!verifierRef.current) verifierRef.current = new RecaptchaVerifier(auth, 'arrival-recaptcha', { size: 'invisible' });
        confirmRef.current = await signInWithPhoneNumber(auth, d.phone, verifierRef.current);
        setSentTo(d?.phone_last4 || '');
        setCooldown(30);
        toast.success(d?.details_sent ? 'Details and code sent to the patient' : 'Code sent to the patient');
        return;
      }
      const d = await call('send');
      setSentTo(d?.phone_last4 || '');
      setCooldown(30);
      toast.success('Details and code sent to the patient');
    } catch (e: any) {
      toast.error(e.message || 'Could not send code');
    } finally { setSending(false); }
  };

  const verify = async () => {
    setVerifying(true);
    try {
      if (useFirebase) {
        if (!confirmRef.current) throw new Error('Send the code first');
        const cred = await confirmRef.current.confirm(otp);
        const idToken = await cred.user.getIdToken();
        await call('firebase_verify', { id_token: idToken });
        try { await signOut(getFirebaseAuth()!); } catch { /* noop */ }
        toast.success('Patient arrival confirmed');
        onVerified();
        return;
      }
      await call('verify');
      toast.success('Patient arrival confirmed');
      onVerified();
    } catch (e: any) {
      toast.error(e?.code === 'auth/invalid-verification-code' ? 'Wrong code. Please check with the patient.' : (e.message || 'Wrong code'));
    } finally { setVerifying(false); }
  };

  return (
    <Dialog open={!!request} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-md z-[200]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> Confirm patient arrival</DialogTitle>
          <DialogDescription>
            Send {request?.patientName || 'the patient'} the date, time and place of {request?.procedureName || 'this procedure'} with a code. The session starts only after you enter the code.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="rounded-md border border-border bg-muted/40 p-3 text-sm space-y-1">
            <div><span className="text-muted-foreground">When:</span> {request?.when || 'Now'}</div>
            <div><span className="text-muted-foreground">Where:</span> {request?.location || 'Clinic'}</div>
          </div>
          <Button type="button" variant="outline" className="w-full h-10 gap-2" onClick={send} disabled={sending || cooldown > 0}>
            {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {sentTo !== null ? (cooldown > 0 ? `Send again in ${cooldown}s` : 'Send code again') : 'Send details & code to patient'}
          </Button>
          {sentTo !== null && (
            <p className="text-xs text-muted-foreground">Sent to mobile ending {sentTo}. Code is valid for 10 minutes.</p>
          )}
          <Input
            inputMode="numeric" maxLength={6} placeholder="Enter 6-digit code from patient"
            value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="h-10 text-center tracking-[0.3em] text-lg" disabled={sentTo === null}
          />
          <div id="arrival-recaptcha" />
          <p className="text-[10px] text-muted-foreground text-center">Protected by reCAPTCHA · Google <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Privacy</a> &amp; <a className="underline" href="https://policies.google.com/terms" target="_blank" rel="noreferrer">Terms</a></p>
        </div>
        <DialogFooter className="flex-wrap gap-2">
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button onClick={verify} disabled={otp.length !== 6 || verifying} className="gap-2">
            {verifying && <Loader2 className="h-4 w-4 animate-spin" />} Verify & start session
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ArrivalOtpDialog;
