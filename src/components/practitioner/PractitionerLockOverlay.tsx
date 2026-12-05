import React, { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { PinKeypad } from './PinKeypad';
import { useActivePractitioner } from '@/contexts/ActivePractitionerContext';
import {
  PractitionerRosterEntry,
  fetchClinicPractitioners,
  otpErrorMessage,
  pinErrorMessage,
  requestPinResetOtp,
  resetPinWithOtp,
  setMyPin,
  changePin,
  verifyPin,
} from '@/shared/practitioner/activePractitioner';
import { supabase } from '@/integrations/supabase/client';
import { ArrowLeft, Loader2, Lock, MessageSquare, Search, ShieldCheck, Stethoscope } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  clinicId: string | null | undefined;
}

const initials = (name: string) =>
  name
    .replace(/^Dr\.?\s*/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map(p => p[0])
    .join('')
    .toUpperCase();

/**
 * Full-screen station lock: pick your profile card, then unlock with your PIN.
 * Everything you sign afterwards is recorded in your name.
 */
export const PractitionerLockOverlay: React.FC<Props> = ({ clinicId }) => {
  const { locked, setUnlocked, dismiss } = useActivePractitioner();
  const [roster, setRoster] = useState<PractitionerRosterEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PractitionerRosterEntry | null>(null);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [stage, setStage] = useState<'enter' | 'create' | 'confirm' | 'otp'>('enter');
  const [busy, setBusy] = useState(false);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  /** Set once an SMS code has been verified — the new PIN is then stored with that code. */
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [phoneHint, setPhoneHint] = useState('');
  const [viaOtp, setViaOtp] = useState(false);
  /** Default PIN (2580) accepted — the person must pick their own before continuing. */
  const [forcedOldPin, setForcedOldPin] = useState<string | null>(null);

  useEffect(() => {
    if (!locked) return;
    supabase.auth.getUser().then(({ data }) => setMyUserId(data?.user?.id ?? null));
  }, [locked]);

  useEffect(() => {
    if (!locked || !clinicId) return;
    setLoading(true);
    fetchClinicPractitioners(clinicId)
      .then(setRoster)
      .catch(() => setRoster([]))
      .finally(() => setLoading(false));
  }, [locked, clinicId]);

  useEffect(() => {
    if (!locked) {
      setSelected(null);
      setPin('');
      setConfirmPin('');
      setStage('enter');
      setOtpCode('');
      setOtpSent(false);
      setPhoneHint('');
      setViaOtp(false);
      setForcedOldPin(null);
    }
  }, [locked]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return roster;
    return roster.filter(
      r =>
        r.full_name.toLowerCase().includes(q) ||
        (r.email || '').toLowerCase().includes(q) ||
        (r.role || '').toLowerCase().includes(q)
    );
  }, [roster, query]);

  if (!locked) return null;

  const choose = (entry: PractitionerRosterEntry) => {
    setSelected(entry);
    setPin('');
    setConfirmPin('');
    setOtpCode('');
    setOtpSent(false);
    setPhoneHint('');
    if (!entry.has_pin) {
      // Someone else's account on a shared station: they prove who they are by SMS.
      setViaOtp(entry.user_id !== myUserId);
      setStage(entry.user_id !== myUserId ? 'otp' : 'create');
    } else {
      setViaOtp(false);
      setStage('enter');
    }
  };

  const sendOtp = async () => {
    if (!selected) return;
    setBusy(true);
    const result = await requestPinResetOtp(selected.user_id);
    setBusy(false);
    if (!result.ok) {
      toast.error(otpErrorMessage(result.error));
      return;
    }
    setOtpSent(true);
    setPhoneHint(result.phone_hint || '');
    toast.success(`Code sent to ${result.phone_hint ? `mobile ending ${result.phone_hint.slice(-4)}` : 'their mobile'}.`);
  };

  const startOtpReset = () => {
    setViaOtp(true);
    setStage('otp');
    setPin('');
    setConfirmPin('');
    setOtpCode('');
    setOtpSent(false);
  };

  const confirmOtp = () => {
    if (otpCode.length !== 6) {
      toast.error('Enter the 6-digit code from the SMS.');
      return;
    }
    setPin('');
    setConfirmPin('');
    setStage('create');
  };

  const unlock = async () => {
    if (!selected || pin.length < 4) return;
    setBusy(true);
    const result = await verifyPin(selected.user_id, pin);
    setBusy(false);
    if (result.ok && result.must_change_pin) {
      setForcedOldPin(pin);
      setViaOtp(false);
      setPin('');
      setConfirmPin('');
      setStage('create');
      toast.info('Welcome! Please choose your own PIN to replace the default one.');
      return;
    }
    if (result.ok) {
      setUnlocked({
        userId: selected.user_id,
        name: selected.full_name,
        role: selected.role,
        licenseNumber: selected.license_number,
      });
      toast.success(`Welcome, ${selected.full_name}`);
      return;
    }
    setPin('');
    toast.error(pinErrorMessage(result));
  };

  const createPin = async () => {
    if (stage === 'create') {
      if (pin.length < 4) return;
      setConfirmPin('');
      setStage('confirm');
      return;
    }
    if (confirmPin !== pin) {
      toast.error('The two PINs do not match. Start again.');
      setPin('');
      setConfirmPin('');
      setStage('create');
      return;
    }
    setBusy(true);
    const result =
      forcedOldPin && selected
        ? await changePin(selected.user_id, forcedOldPin, pin)
        : viaOtp && selected
          ? await resetPinWithOtp(selected.user_id, otpCode, pin)
          : await setMyPin(pin, clinicId ?? null);
    setBusy(false);
    if (!result.ok) {
      toast.error(viaOtp ? otpErrorMessage(result.error) : pinErrorMessage(result));
      if (viaOtp && result.error !== 'otp_invalid') {
        setStage('otp');
        setOtpCode('');
      } else {
        setPin('');
        setConfirmPin('');
        setStage('create');
      }
      return;
    }
    toast.success('Your PIN is set.');
    if (selected) {
      setUnlocked({
        userId: selected.user_id,
        name: selected.full_name,
        role: selected.role,
        licenseNumber: selected.license_number,
      });
    }
  };

  return (
    <div className="fixed inset-0 z-alert bg-[#0a0a0a] flex items-center justify-center p-4">
      <div className="absolute top-1/4 left-1/4 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
      <div
        className="absolute bottom-1/4 right-1/4 h-52 w-52 rounded-full bg-emerald-500/15 blur-2xl animate-pulse"
        style={{ animationDelay: '1.2s' }}
      />

      <Card className="relative w-full max-w-lg rounded-2xl border-border/50 bg-card/95 p-6 shadow-2xl backdrop-blur-sm">
        {!selected ? (
          <>
            <div className="mb-5 text-center">
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10">
                <Lock className="h-5 w-5 text-primary" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Who is using this station?</h2>
              <p className="text-sm text-muted-foreground">
                Pick your name, then unlock with your PIN. Everything you sign is recorded in your name.
              </p>
            </div>

            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search name or role…"
                className="h-10 pl-9"
              />
            </div>

            <ScrollArea className="h-[300px] pr-2">
              {loading ? (
                <div className="flex h-full items-center justify-center py-10">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              ) : results.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No team members found for this clinic.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {results.map(r => (
                    <button
                      key={r.user_id}
                      onClick={() => choose(r)}
                      className="flex items-center gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent"
                    >
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                        {initials(r.full_name)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">{r.full_name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {r.specialization || r.role.replace(/_/g, ' ')}
                        </p>
                      </div>
                      {r.has_pin ? (
                        <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
                      ) : (
                        <Badge variant="outline" className="shrink-0 text-[10px]">
                          No PIN
                        </Badge>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </ScrollArea>

            <Button variant="ghost" className="mt-4 w-full text-muted-foreground" onClick={dismiss}>
              Continue without switching
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="sm"
              className="mb-3 -ml-2 text-muted-foreground"
              onClick={() => { setSelected(null); setForcedOldPin(null); }}
            >
              <ArrowLeft className="mr-1 h-4 w-4" /> Back
            </Button>

            <div className="mb-5 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
                {initials(selected.full_name)}
              </div>
              <h2 className="text-lg font-semibold text-foreground">{selected.full_name}</h2>
              <p className="flex items-center justify-center gap-1.5 text-sm text-muted-foreground">
                <Stethoscope className="h-3.5 w-3.5" />
                {selected.specialization || selected.role.replace(/_/g, ' ')}
                {selected.license_number ? ` · ${selected.license_number}` : ''}
              </p>
              <p className="mt-3 text-sm text-muted-foreground">
                {stage === 'otp'
                  ? otpSent
                    ? `Enter the 6-digit code sent to the mobile ending ${phoneHint.slice(-4)}`
                    : 'We will text a one-time code to the mobile number saved for this person'
                  : stage === 'enter'
                    ? 'Enter your 4-digit PIN'
                    : stage === 'create'
                      ? forcedOldPin
                        ? 'First login: choose your own 4-digit PIN (not 2580)'
                        : 'Choose a new 4-digit PIN'
                      : 'Re-enter your new PIN to confirm'}
              </p>
            </div>

            {stage === 'otp' ? (
              <div className="mx-auto w-full max-w-[280px] space-y-3">
                {otpSent && (
                  <Input
                    value={otpCode}
                    onChange={e => setOtpCode(e.target.value.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="______"
                    inputMode="numeric"
                    autoFocus
                    className="h-12 text-center text-xl tracking-[0.5em] font-mono"
                  />
                )}
                <Button className="h-11 w-full" onClick={otpSent ? confirmOtp : sendOtp} disabled={busy}>
                  {busy ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <MessageSquare className="mr-2 h-4 w-4" />
                  )}
                  {otpSent ? 'Verify code' : 'Send code by SMS'}
                </Button>
                {otpSent && (
                  <Button variant="ghost" className="w-full text-xs text-muted-foreground" onClick={sendOtp} disabled={busy}>
                    Resend code
                  </Button>
                )}
              </div>
            ) : (
              <PinKeypad
                value={stage === 'confirm' ? confirmPin : pin}
                onChange={stage === 'confirm' ? setConfirmPin : setPin}
                onSubmit={stage === 'enter' ? unlock : createPin}
                busy={busy}
              />
            )}

            {stage === 'enter' && (
              <div className="mt-5 text-center">
                <Button variant="link" size="sm" className="text-xs" onClick={startOtpReset}>
                  Forgot your PIN? Reset it by SMS
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
};
