import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { normalizeStorageUrl } from '@/lib/env/storageUrl';


export interface ClinicBranding {
  name: string;
  address?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  logoUrl?: string;
  faviconUrl?: string;
}

const DEFAULT: ClinicBranding = { name: 'Medikno Clinic' };

const cache = new Map<string, ClinicBranding>();

/** Drop a clinic from the in-memory cache so a fresh fetch picks up new branding. */
export function invalidateClinicBranding(clinicId?: string | null) {
  if (clinicId) cache.delete(clinicId);
  else cache.clear();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('clinic-branding-invalidated', { detail: { clinicId } }));
  }
}

export function useClinicBranding(clinicId?: string | null) {
  const [revision, setRevision] = useState(0);
  const [branding, setBranding] = useState<ClinicBranding>(() =>
    clinicId && cache.has(clinicId) ? cache.get(clinicId)! : DEFAULT
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleInvalidation = (e: Event) => {
      const detail = (e as CustomEvent<{ clinicId?: string | null }>).detail;
      if (!detail?.clinicId || !clinicId || detail.clinicId === clinicId) {
        if (clinicId) cache.delete(clinicId);
        setRevision((r) => r + 1);
      }
    };
    window.addEventListener('clinic-branding-invalidated', handleInvalidation);
    return () => window.removeEventListener('clinic-branding-invalidated', handleInvalidation);
  }, [clinicId]);

  useEffect(() => {
    if (!clinicId) { setBranding(DEFAULT); return; }
    if (cache.has(clinicId)) { setBranding(cache.get(clinicId)!); return; }
    let active = true;
    setLoading(true);
    (async () => {
      const { data } = await supabase
        .from('clinics')
        .select('clinic_name, address, phone, email, gstin, clinic_logo_url, clinic_favicon_url')
        .eq('id', clinicId)
        .maybeSingle();
      if (!active) return;
      const row = data as any;
      const next: ClinicBranding = row
        ? {
            name: row.clinic_name || DEFAULT.name,
            address: row.address || undefined,
            phone: row.phone || undefined,
            email: row.email || undefined,
            gstin: row.gstin || undefined,
            logoUrl: normalizeStorageUrl(row.clinic_logo_url) || undefined,
            faviconUrl: normalizeStorageUrl(row.clinic_favicon_url) || undefined,
          }

        : DEFAULT;
      cache.set(clinicId, next);
      setBranding(next);
      setLoading(false);
    })().catch(() => active && setLoading(false));
    return () => { active = false; };
  }, [clinicId, revision]);

  return { branding, loading };
}

const providerCache = new Map<string, string>();

export function useClinicBrandingByProvider(providerId?: string | null) {
  const [clinicId, setClinicId] = useState<string | null>(
    providerId && providerCache.has(providerId) ? providerCache.get(providerId)! : null
  );
  useEffect(() => {
    if (!providerId) { setClinicId(null); return; }
    if (providerCache.has(providerId)) { setClinicId(providerCache.get(providerId)!); return; }
    let active = true;
    (async () => {
      const { data } = await supabase
        .from('doctor_profiles')
        .select('clinic_id')
        .eq('user_id', providerId)
        .maybeSingle();
      if (!active) return;
      if (data?.clinic_id) {
        providerCache.set(providerId, data.clinic_id);
        setClinicId(data.clinic_id);
      }
    })();
    return () => { active = false; };
  }, [providerId]);
  return useClinicBranding(clinicId);
}
