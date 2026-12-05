import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinicBranding, type ClinicBranding } from '@/hooks/useClinicBranding';

/**
 * Resolves the clinic a signed-in patient belongs to (their most recent active
 * clinic relationship) so the patient portal can wear that clinic's branding.
 */
export function usePatientClinicId() {
  const [clinicId, setClinicId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id;
      if (!userId) return;
      const { data } = await supabase
        .from('clinic_patient_relationships')
        .select('clinic_id, created_at')
        .eq('patient_id', userId)
        .is('deleted_at', null)
        .order('created_at', { ascending: false })
        .limit(1);
      if (!active) return;
      const row = (data ?? [])[0] as any;
      if (row?.clinic_id) setClinicId(row.clinic_id as string);
    })();
    return () => { active = false; };
  }, []);

  return clinicId;
}

/** Swap the browser tab icon for the clinic's own favicon. */
const applyFavicon = (url?: string) => {
  if (!url) return;
  const head = document.head;
  head.querySelectorAll('link[data-clinic-favicon="true"]').forEach((el) => el.remove());
  head.querySelectorAll('link[rel~="icon"]').forEach((el) => el.setAttribute('disabled', 'true'));
  const link = document.createElement('link');
  link.rel = 'icon';
  link.href = url;
  link.dataset.clinicFavicon = 'true';
  head.appendChild(link);
};

/**
 * Applies the patient's clinic branding to the portal shell: tab title and
 * favicon. Returns the branding so callers can also render the logo and name.
 */
export function usePatientPortalBranding(): { branding: ClinicBranding; clinicId: string | null } {
  const clinicId = usePatientClinicId();
  const { branding } = useClinicBranding(clinicId);

  useEffect(() => {
    if (!clinicId) return;
    if (branding.name) document.title = branding.name;
    applyFavicon(branding.faviconUrl);
  }, [clinicId, branding.name, branding.faviconUrl]);

  return { branding, clinicId };
}
