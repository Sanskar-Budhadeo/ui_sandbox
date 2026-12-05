import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import {
  PortalAccessConfig,
  DEFAULT_PORTAL_ACCESS,
  isDoctorRouteEnabled,
  isAdminRouteEnabled,
  isClinicAdminPortalLinkEnabled,
  adminRoutesForDoctor,
} from '@/config/doctorPortalRouteCatalog';

const readPortalAccess = (settings: any): PortalAccessConfig => {
  const raw = settings?.portal_access;
  if (!raw || typeof raw !== 'object') return DEFAULT_PORTAL_ACCESS;
  return {
    doctorRoutes: raw.doctorRoutes ?? {},
    adminRoutesOnDoctor: raw.adminRoutesOnDoctor ?? {},
    clinicAdminPortalLink: raw.clinicAdminPortalLink !== false,
  };
};

export const usePortalAccess = () => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id ?? null;

  const { data, isLoading } = useQuery({
    queryKey: ['portal-access', clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    queryFn: async (): Promise<PortalAccessConfig> => {
      const { data, error } = await supabase
        .from('clinics')
        .select('settings')
        .eq('id', clinicId!)
        .maybeSingle();
      if (error) throw error;
      return readPortalAccess(data?.settings);
    },
  });

  const cfg = data ?? DEFAULT_PORTAL_ACCESS;

  return {
    config: cfg,
    loading: isLoading,
    isRouteEnabled: (key: string) => isDoctorRouteEnabled(cfg, key),
    isAdminRouteEnabled: (key: string) => isAdminRouteEnabled(cfg, key),
    isClinicAdminPortalLinkEnabled: isClinicAdminPortalLinkEnabled(cfg),
    enabledAdminRoutes: adminRoutesForDoctor.filter((r) =>
      isAdminRouteEnabled(cfg, r.key)
    ),
  };
};


export const useSavePortalAccess = () => {
  const { clinic, refetch } = useClinic();
  const qc = useQueryClient();

  return async (next: PortalAccessConfig) => {
    if (!clinic?.id) throw new Error('No clinic');
    const mergedSettings = {
      ...((clinic.settings as Record<string, any>) ?? {}),
      portal_access: next,
    } as any;
    const { error } = await supabase
      .from('clinics')
      .update({ settings: mergedSettings })
      .eq('id', clinic.id);
    if (error) throw error;
    await refetch();
    qc.invalidateQueries({ queryKey: ['portal-access', clinic.id] });
  };
};
