import { useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { useTranslation } from '@/contexts/TranslationContext';

/**
 * Applies the clinic's portal language (set in the Deployment Dashboard)
 * unless this user has picked a language themselves from the globe menu.
 */
export const ClinicLanguageSync = () => {
  const { clinic } = useClinic();
  const { applyClinicDefault } = useTranslation();
  const clinicId = clinic?.id;

  useEffect(() => {
    if (!clinicId) return;
    let cancelled = false;
    (async () => {
      const { data } = await (supabase.from('clinics') as any)
        .select('default_language')
        .eq('id', clinicId)
        .maybeSingle();
      if (!cancelled && data?.default_language) applyClinicDefault(data.default_language);
    })();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinicId]);

  return null;
};
