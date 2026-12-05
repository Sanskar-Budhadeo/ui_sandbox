/**
 * Pre-printed stationery (KAN-109): when a clinic prints on paper that already
 * carries its letterhead, paper printouts hide the clinic header/logo and leave
 * blank space at the top. Digital PDFs, WhatsApp and email keep full branding,
 * because the rules only apply under @media print in print windows.
 *
 * The setting is cached on this device so print windows can open synchronously.
 */
import { supabase } from '@/integrations/supabase/client';

const KEY = 'medikno:preprinted-stationery';

export interface PreprintedSetting { enabled: boolean; topMm: number }

export const getPreprintedSetting = (clinicId?: string | null): PreprintedSetting => {
  try {
    const v = JSON.parse(localStorage.getItem(clinicId ? `${KEY}:${clinicId}` : KEY) || 'null');
    if (v && typeof v.enabled === 'boolean') return { enabled: v.enabled, topMm: Number(v.topMm) || 45 };
  } catch { /* ignore */ }
  return { enabled: false, topMm: 45 };
};

export const cachePreprintedSetting = (s: PreprintedSetting, clinicId?: string | null) => {
  try { localStorage.setItem(clinicId ? `${KEY}:${clinicId}` : KEY, JSON.stringify(s)); } catch { /* ignore */ }
};

/** Refresh the cached setting for a clinic (fire-and-forget safe). */
export const loadPreprintedSetting = async (clinicId?: string | null): Promise<PreprintedSetting> => {
  if (!clinicId) return { enabled: false, topMm: 45 };
  const { data, error } = await (supabase.from('clinics') as any)
    .select('print_preprinted_stationery, print_preprinted_top_mm')
    .eq('id', clinicId)
    .maybeSingle();
  if (error) throw error;
  const s: PreprintedSetting = {
    enabled: !!data?.print_preprinted_stationery,
    topMm: Number(data?.print_preprinted_top_mm) || 45,
  };
  cachePreprintedSetting(s, clinicId);
  return s;
};

/** CSS injected into paper-print windows. Empty when the clinic doesn't use pre-printed paper. */
export const preprintedPrintCss = (s: PreprintedSetting = getPreprintedSetting()): string =>
  s.enabled
    ? `@media print{.clinic-print-header,.lh-art,.mk-hd-l{display:none!important}body{padding-top:${Math.max(0, s.topMm)}mm!important}.rx-letterhead-page{padding-top:0!important}}`
    : '';
