import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

export type RxBuiltInKey =
  | 'vitals' | 'assessment' | 'bodyMap' | 'diagnosis' | 'medications'
  | 'procedures' | 'labs' | 'products' | 'instructions' | 'warnings' | 'followUp';

export interface RxSection {
  key: string; // built-in key or `custom:<id>`
  title: string;
  enabled: boolean;
  custom?: boolean;
  placeholder?: string;
}

export const RX_BUILT_IN_SECTIONS: RxSection[] = [
  { key: 'vitals', title: 'Vitals (BP, Pulse, Temp, SpO₂, Weight)', enabled: true },
  { key: 'assessment', title: 'Assessment', enabled: true },
  { key: 'bodyMap', title: 'Body Diagram', enabled: true },
  { key: 'diagnosis', title: 'Diagnosis', enabled: true },
  { key: 'medications', title: 'Medications', enabled: true },
  { key: 'procedures', title: 'Procedures', enabled: true },
  { key: 'labs', title: 'Lab Tests', enabled: true },
  { key: 'products', title: 'Products Sold', enabled: true },
  { key: 'instructions', title: 'General Instructions', enabled: true },
  { key: 'warnings', title: 'Warnings & Precautions', enabled: true },
  { key: 'followUp', title: 'Follow-up Date', enabled: true },
];

/** Medications can never be switched off: a prescription without them is not a prescription. */
export const RX_LOCKED_SECTIONS = new Set(['medications']);

/** Merge a saved layout with the built-ins so new built-in sections always appear. */
export function normalizeRxLayout(saved: unknown): RxSection[] {
  const list = Array.isArray(saved) ? (saved as RxSection[]) : [];
  const out: RxSection[] = [];
  const seen = new Set<string>();
  for (const s of list) {
    if (!s || typeof s.key !== 'string' || seen.has(s.key)) continue;
    const builtIn = RX_BUILT_IN_SECTIONS.find((b) => b.key === s.key);
    if (!builtIn && !s.custom) continue;
    seen.add(s.key);
    out.push({
      ...(builtIn || {}),
      ...s,
      title: builtIn ? builtIn.title : String(s.title || 'Custom section'),
      enabled: RX_LOCKED_SECTIONS.has(s.key) ? true : s.enabled !== false,
    });
  }
  for (const b of RX_BUILT_IN_SECTIONS) if (!seen.has(b.key)) out.push({ ...b });
  return out;
}

export function rxOrderMap(layout: RxSection[]): Record<string, number> {
  return Object.fromEntries(layout.map((s, i) => [s.key, i]));
}

export function isRxSectionOn(layout: RxSection[], key: string): boolean {
  return layout.find((s) => s.key === key)?.enabled !== false;
}

const META_KEY = 'rx_section_layout';

/**
 * Resolved layout: doctor's own (if the clinic allows) → clinic's per-doctor → clinic-wide → default.
 * Clinic rows are only read for the given clinic, so another clinic's layout never leaks in.
 */
export function useRxSectionLayout(clinicId?: string | null) {
  const [layout, setLayout] = useState<RxSection[]>(() => normalizeRxLayout(null));
  const [locked, setLocked] = useState(false);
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
          .select('doctor_user_id, layout, allow_doctor_override')
          .eq('clinic_id', clinicId);
        const list = (rows || []) as any[];
        clinicRow = list.find((r) => r.doctor_user_id === uid) || list.find((r) => !r.doctor_user_id) || null;
      }
      if (!active) return;
      const isLocked = !!clinicRow && clinicRow.allow_doctor_override === false;
      setLocked(isLocked);
      const pick = !isLocked && Array.isArray(own) && own.length ? own : clinicRow?.layout ?? own;
      setLayout(normalizeRxLayout(pick));
    })();
    return () => { active = false; };
  }, [clinicId]);
  const save = useCallback(async (next: RxSection[]) => {
    if (locked) return new Error('Your clinic admin manages prescription sections.');
    const normalized = normalizeRxLayout(next);
    setLayout(normalized);
    const { error } = await supabase.auth.updateUser({ data: { [META_KEY]: normalized } });
    return error;
  }, [locked]);
  return { layout, save, locked };
}
