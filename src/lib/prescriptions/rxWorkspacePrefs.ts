import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type RxWorkspaceMode = 'single' | 'steps';
export interface RxWorkspacePrefs { mode: RxWorkspaceMode; grouping: boolean }

const META_KEY = 'rx_workspace_prefs';
export const DEFAULT_RX_WORKSPACE: RxWorkspacePrefs = { mode: 'steps', grouping: false };

/** Doctor's own choice (if the clinic allows) → clinic's per-doctor → clinic-wide → step-by-step, no grouping. */
export function resolveRxWorkspacePrefs(own: Partial<RxWorkspacePrefs> | null | undefined, clinicRow: any): RxWorkspacePrefs & { locked: boolean } {
  const locked = !!clinicRow && clinicRow.allow_doctor_override === false;
  const clinic: Partial<RxWorkspacePrefs> = {
    mode: clinicRow?.workspace_mode ?? undefined,
    grouping: clinicRow?.group_by_category ?? undefined,
  };
  const mine = locked ? {} : (own || {});
  const mode = (mine.mode ?? clinic.mode ?? DEFAULT_RX_WORKSPACE.mode) === 'single' ? 'single' : 'steps';
  const grouping = typeof mine.grouping === 'boolean' ? mine.grouping : typeof clinic.grouping === 'boolean' ? clinic.grouping : DEFAULT_RX_WORKSPACE.grouping;
  return { mode, grouping, locked };
}

export function useRxWorkspacePrefs(clinicId?: string | null) {
  const [prefs, setPrefs] = useState<RxWorkspacePrefs & { locked: boolean; loaded: boolean }>({ ...DEFAULT_RX_WORKSPACE, locked: false, loaded: false });
  useEffect(() => {
    let active = true;
    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const user = sessionData.session?.user;
      const uid = user?.id;
      const own = (user?.user_metadata as any)?.[META_KEY];
      let clinicRow: any = null;
      if (clinicId && uid) {
        const { data: rows } = await (supabase as any)
          .from('clinic_rx_section_layouts')
          .select('doctor_user_id, allow_doctor_override, workspace_mode, group_by_category')
          .eq('clinic_id', clinicId);
        const list = (rows || []) as any[];
        clinicRow = list.find((r) => r.doctor_user_id === uid) || list.find((r) => !r.doctor_user_id) || null;
      }
      if (active) setPrefs({ ...resolveRxWorkspacePrefs(own, clinicRow), loaded: true });
    })();
    return () => { active = false; };
  }, [clinicId]);
  const save = useCallback(async (patch: Partial<RxWorkspacePrefs>) => {
    if (prefs.locked) return new Error('Your clinic admin manages this setting.');
    const next = { mode: patch.mode ?? prefs.mode, grouping: patch.grouping ?? prefs.grouping };
    setPrefs((p) => ({ ...p, ...next }));
    const { error } = await supabase.auth.updateUser({ data: { [META_KEY]: next } });
    return error;
  }, [prefs]);
  return { ...prefs, save };
}
