import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { logSetupEvent } from './setupLog';

export interface ClinicSetupSession {
  id: string;
  clinic_id: string | null;
  status: string;
  current_step: number;
  wizard_snapshot: Record<string, unknown> | null;
}

interface UseClinicSetupSessionOptions {
  /** Only start/resume a session while the wizard is open. */
  enabled: boolean;
  /** Set when completing an existing clinic's setup. */
  clinicId?: string | null;
}

/**
 * Server-side setup session.
 *
 * The session lives in `clinic_setup_sessions`, so refreshing the page or
 * reopening the wizard resumes the same setup instead of starting a new one —
 * and because a session can hold only one clinic, pressing Next again can never
 * create a second clinic.
 */
export function useClinicSetupSession({ enabled, clinicId }: UseClinicSetupSessionOptions) {
  const [session, setSession] = useState<ClinicSetupSession | null>(null);
  const [loading, setLoading] = useState(false);
  const startingRef = useRef(false);

  useEffect(() => {
    if (!enabled) {
      startingRef.current = false;
      return;
    }
    if (session || startingRef.current) return;

    startingRef.current = true;
    setLoading(true);

    (async () => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        const userId = auth?.user?.id;
        if (!userId) return;

        // Resume: by clinic when completing an existing clinic, otherwise the
        // admin's own unfinished session.
        let existing: ClinicSetupSession | null = null;

        if (clinicId) {
          const { data } = await supabase
            .from('clinic_setup_sessions')
            .select('id, clinic_id, status, current_step, wizard_snapshot')
            .eq('clinic_id', clinicId)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          existing = (data as ClinicSetupSession) ?? null;
        } else {
          const { data } = await supabase
            .from('clinic_setup_sessions')
            .select('id, clinic_id, status, current_step, wizard_snapshot')
            .eq('created_by', userId)
            .eq('status', 'in_progress')
            .is('clinic_id', null)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();
          existing = (data as ClinicSetupSession) ?? null;
        }

        if (existing) {
          setSession(existing);
          return;
        }

        const { data: created, error } = await supabase
          .from('clinic_setup_sessions')
          .insert({
            created_by: userId,
            clinic_id: clinicId ?? null,
            status: 'in_progress',
            current_step: 1,
          })
          .select('id, clinic_id, status, current_step, wizard_snapshot')
          .single();

        if (error) throw error;
        setSession(created as ClinicSetupSession);
        await logSetupEvent({
          sessionId: (created as ClinicSetupSession).id,
          clinicId: clinicId ?? null,
          stepNumber: 1,
          stepKey: 'session',
          action: 'session_started',
          message: 'Clinic setup session started',
        });
      } catch (err) {
        console.warn('[useClinicSetupSession] could not start session', err);
      } finally {
        setLoading(false);
        startingRef.current = false;
      }
    })();
  }, [enabled, clinicId, session]);

  /** Remembers where the setup got to, so a refresh resumes on that step. */
  const saveProgress = useCallback(
    async (step: number, snapshot?: Record<string, unknown>) => {
      if (!session?.id) return;
      try {
        await supabase
          .from('clinic_setup_sessions')
          .update({
            current_step: step,
            ...(snapshot ? { wizard_snapshot: snapshot as any } : {}),
          })
          .eq('id', session.id);
      } catch (err) {
        console.warn('[useClinicSetupSession] could not save progress', err);
      }
    },
    [session?.id],
  );

  const attachClinic = useCallback(
    (id: string) => {
      setSession((prev) => (prev ? { ...prev, clinic_id: prev.clinic_id ?? id } : prev));
    },
    [],
  );

  const completeSession = useCallback(async () => {
    if (!session?.id) return;
    try {
      await supabase
        .from('clinic_setup_sessions')
        .update({ status: 'completed', completed_at: new Date().toISOString() })
        .eq('id', session.id);
      await logSetupEvent({
        sessionId: session.id,
        clinicId: session.clinic_id,
        stepKey: 'session',
        action: 'session_completed',
        message: 'Clinic setup session completed',
      });
    } catch (err) {
      console.warn('[useClinicSetupSession] could not complete session', err);
    }
    setSession(null);
  }, [session?.id, session?.clinic_id]);

  /** Drops the in-memory handle without closing the session, so it can resume. */
  const releaseSession = useCallback(() => setSession(null), []);

  /**
   * Cancelled before a clinic was created: close the session so the next open
   * starts a clean setup instead of resuming half-typed details forever.
   */
  const abandonSession = useCallback(async () => {
    const current = session;
    setSession(null);
    if (!current?.id || current.clinic_id) return;
    try {
      await supabase
        .from('clinic_setup_sessions')
        .update({ status: 'abandoned', completed_at: new Date().toISOString() })
        .eq('id', current.id);
      await logSetupEvent({
        sessionId: current.id,
        clinicId: null,
        stepKey: 'session',
        action: 'session_abandoned',
        message: 'Clinic setup cancelled before any clinic was created',
      });
    } catch (err) {
      console.warn('[useClinicSetupSession] could not abandon session', err);
    }
  }, [session]);

  return { session, sessionId: session?.id ?? null, loading, saveProgress, attachClinic, completeSession, releaseSession, abandonSession };
}
