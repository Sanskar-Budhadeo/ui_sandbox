import { supabase } from '@/integrations/supabase/client';
import { readEdgeFunctionError } from '@/lib/edgeFunctionError';
import type { NewDoctorData } from './types';

export interface EnsuredDoctor {
  userId: string;
  temporaryPassword: string | null;
  /** true when the account already existed (double-click, retry, re-run) */
  reused: boolean;
}

/**
 * Creates the doctor account, or reuses the one that already exists for this
 * email. Pressing the button twice therefore continues the setup instead of
 * failing with "a doctor with this email already exists in the clinic".
 */
export async function ensureDoctorAccount(
  clinicId: string,
  doctor: NewDoctorData,
): Promise<EnsuredDoctor> {
  const email = (doctor.email || '').trim().toLowerCase();
  if (!email) throw new Error('Email is required to create the doctor account.');

  // Check if an existing profile with this email already exists
  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id')
    .ilike('email', email)
    .maybeSingle();

  if (existingProfile?.id) {
    // Only allow if this exact doctor was already created for THIS clinic (idempotent setup retry)
    const { data: existingDoctor } = await supabase
      .from('doctor_profiles')
      .select('user_id, clinic_id')
      .eq('user_id', existingProfile.id)
      .eq('clinic_id', clinicId)
      .maybeSingle();

    if (existingDoctor) {
      return { userId: existingDoctor.user_id, temporaryPassword: null, reused: true };
    }

    // Otherwise, this email belongs to an existing account elsewhere — reject it!
    throw new Error('An account with this email address already exists. Every individual must have their own unique email ID.');
  }

  // Pre-check with check_email_available RPC
  const { data: checkRes } = await (supabase.rpc as any)('check_email_available', {
    p_email: email,
  });
  if (checkRes && !checkRes.available) {
    throw new Error(checkRes.reason || 'An account with this email address already exists. Every individual must have their own unique email ID.');
  }

  const response = await supabase.functions.invoke('register-clinic-doctor', {
    body: {
      clinic_id: clinicId,
      email,
      full_name: doctor.full_name,
      phone: doctor.phone || null,
      medical_license_number: doctor.medical_license_number,
      specialization: doctor.specialization
        ? doctor.specialization.split(',').map((s) => s.trim()).filter(Boolean)
        : [],
    },
  });

  if (response.error) {
    throw new Error(await readEdgeFunctionError(response.error, 'Failed to create doctor'));
  }
  const result = response.data;
  if (!result?.success) throw new Error(result?.error || 'Failed to create doctor');

  return {
    userId: result.doctor.id,
    temporaryPassword: result.temporary_password ?? null,
    reused: false,
  };
}
