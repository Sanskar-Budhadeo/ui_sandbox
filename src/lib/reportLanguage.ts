/**
 * Patient report language — separate from the app UI language.
 * Stored on the device and in profiles.preferred_language so the server-side
 * AI analysis writes reports in it (ingredient/drug names stay English).
 */
import { supabase } from '@/integrations/supabase/client';

export const REPORT_LANG_KEY = 'medikno:report-lang';

export const getReportLanguage = (): string => {
  try {
    return localStorage.getItem(REPORT_LANG_KEY) || localStorage.getItem('mediknow_language') || 'en';
  } catch {
    return 'en';
  }
};

export const setReportLanguage = async (code: string, opts: { deviceOnly?: boolean } = {}) => {
  try { localStorage.setItem(REPORT_LANG_KEY, code); } catch { /* ignore */ }
  try {
    const { Preferences } = await import('@capacitor/preferences');
    await Preferences.set({ key: REPORT_LANG_KEY, value: code });
  } catch { /* web */ }
  if (opts.deviceOnly) return;
  try {
    const { data } = await supabase.auth.getUser();
    if (data?.user) {
      await supabase.from('profiles').update({ preferred_language: code } as any).eq('id', data.user.id);
    }
  } catch { /* offline — retried on next change */ }
};
