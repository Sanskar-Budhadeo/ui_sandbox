import { supabase } from '@/integrations/supabase/client';

export interface PractitionerRosterEntry {
  user_id: string;
  full_name: string;
  email: string | null;
  role: string;
  specialization: string | null;
  license_number: string | null;
  has_pin: boolean;
}

export interface ActivePractitioner {
  userId: string;
  name: string;
  role: string;
  licenseNumber: string | null;
  unlockedAt: string;
}

const STORAGE_KEY = 'medikno.activePractitioner';

/** The practitioner currently unlocked on this device (used for audit attribution). */
export function readActivePractitioner(): ActivePractitioner | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as ActivePractitioner) : null;
  } catch {
    return null;
  }
}

export function writeActivePractitioner(value: ActivePractitioner | null) {
  try {
    if (value) localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* private mode — attribution falls back to the signed-in account */
  }
}

export async function fetchClinicPractitioners(clinicId: string): Promise<PractitionerRosterEntry[]> {
  const { data, error } = await supabase.rpc('list_clinic_practitioners' as any, { p_clinic_id: clinicId });
  if (error) throw error;
  return (data || []) as unknown as PractitionerRosterEntry[];
}

export interface PinResult {
  ok: boolean;
  error?: 'not_authenticated' | 'invalid_pin' | 'no_pin_set' | 'wrong_pin' | 'locked' | string;
  attempts_left?: number;
  locked_until?: string;
  must_change_pin?: boolean;
}

export async function setMyPin(pin: string, clinicId?: string | null): Promise<PinResult> {
  const { data, error } = await supabase.rpc('set_practitioner_pin' as any, {
    p_pin: pin,
    p_clinic_id: clinicId ?? null,
  });
  if (error) return { ok: false, error: error.message };
  return (data || { ok: false }) as unknown as PinResult;
}

/** Replaces the default/old PIN at a shared station; needs the current PIN. */
export async function changePin(userId: string, oldPin: string, newPin: string): Promise<PinResult> {
  const { data, error } = await supabase.rpc('change_practitioner_pin' as any, {
    p_user_id: userId,
    p_old_pin: oldPin,
    p_new_pin: newPin,
  });
  if (error) return { ok: false, error: error.message };
  return (data || { ok: false }) as unknown as PinResult;
}

export async function verifyPin(userId: string, pin: string): Promise<PinResult> {
  const { data, error } = await supabase.rpc('verify_practitioner_pin' as any, {
    p_user_id: userId,
    p_pin: pin,
  });
  if (error) return { ok: false, error: error.message };
  return (data || { ok: false }) as unknown as PinResult;
}

export async function myPinExists(): Promise<boolean> {
  const { data } = await supabase.auth.getUser();
  const uid = data?.user?.id;
  if (!uid) return false;
  const { data: row } = await supabase
    .from('practitioner_pins' as any)
    .select('user_id')
    .eq('user_id', uid)
    .maybeSingle();
  return !!row;
}

export interface OtpRequestResult {
  ok: boolean;
  error?: string;
  phone_hint?: string;
  expires_at?: string;
}

/** Sends a one-time code by SMS to the practitioner's own phone so they can reset their PIN. */
export async function requestPinResetOtp(userId: string): Promise<OtpRequestResult> {
  const { data, error } = await supabase.functions.invoke('practitioner-pin-otp', {
    body: { user_id: userId },
  });
  if (error) {
    const fromBody = (data as OtpRequestResult | null)?.error;
    return { ok: false, error: fromBody || error.message };
  }
  return (data || { ok: false }) as OtpRequestResult;
}

/** Verifies the SMS code and stores the new PIN. */
export async function resetPinWithOtp(userId: string, otp: string, pin: string): Promise<PinResult> {
  const { data, error } = await supabase.rpc('reset_practitioner_pin_with_otp' as any, {
    p_user_id: userId,
    p_otp: otp,
    p_pin: pin,
  });
  if (error) return { ok: false, error: error.message };
  return (data || { ok: false }) as unknown as PinResult;
}

export function otpErrorMessage(error?: string): string {
  switch (error) {
    case 'no_phone_on_file':
      return 'No mobile number is saved for this person. Ask your clinic admin to add it.';
    case 'too_many_requests':
      return 'Too many codes requested. Please wait 10 minutes and try again.';
    case 'sms_failed':
      return 'The code could not be sent by SMS. Please try again in a moment.';
    case 'profile_not_found':
      return 'This person was not found.';
    case 'otp_not_found':
      return 'Request a new code first.';
    case 'otp_expired':
      return 'That code has expired. Request a new one.';
    case 'otp_locked':
      return 'Too many wrong codes. Request a new one.';
    case 'otp_invalid':
      return 'That code is not correct.';
    default:
      return error || 'Something went wrong. Please try again.';
  }
}

export function pinErrorMessage(result: PinResult): string {
  switch (result.error) {
    case 'no_pin_set':
      return 'No PIN has been set up for this person yet.';
    case 'wrong_pin':
      return result.attempts_left !== undefined
        ? `Incorrect PIN. ${result.attempts_left} attempt${result.attempts_left === 1 ? '' : 's'} left.`
        : 'Incorrect PIN.';
    case 'locked':
      return 'Too many wrong attempts. Try again in 10 minutes or reset the PIN.';
    case 'invalid_pin':
      return 'Enter a 4 to 6 digit PIN.';
    case 'weak_pin':
      return 'That PIN is too easy to guess. Do not use 2580, 1234 or repeated digits.';
    case 'not_authenticated':
      return 'Your session has expired. Please sign in again.';
    default:
      return result.error || 'Could not verify the PIN.';
  }
}
