import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import {
  ALL_PORTAL_ROUTES,
  PortalRouteDef,
} from '@/config/portalRouteCatalog';

export interface AccessRow {
  role_key: string;
  route_key: string;
  enabled: boolean;
}

const tableRef = () => (supabase as any).from('clinic_role_access');

const isRequired = (routeKey: string): boolean => {
  const def = ALL_PORTAL_ROUTES.find((r) => r.key === routeKey);
  return !!def?.required;
};

/**
 * Loads the entire `clinic_role_access` matrix for the current clinic.
 * Missing rows = enabled. Required routes are always enabled regardless.
 * The clinic `owner` role is never gateable (always enabled).
 */
export const useRouteAccess = (roleKey?: string | null) => {
  const { clinic } = useClinic();
  const clinicId = clinic?.id ?? null;

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ['clinic-role-access', clinicId],
    enabled: !!clinicId,
    queryFn: async (): Promise<AccessRow[]> => {
      const { data, error } = await tableRef()
        .select('role_key, route_key, enabled')
        .eq('clinic_id', clinicId!);
      if (error) throw error;
      return (data ?? []) as AccessRow[];
    },
  });

  // Build a quick lookup: `${role}:${routeKey}` -> enabled
  const map = useMemo(() => {
    const m = new Map<string, boolean>();
    rows.forEach((r) => m.set(`${r.role_key}:${r.route_key}`, r.enabled));
    return m;
  }, [rows]);

  const isRouteEnabled = (routeKey: string, role?: string | null): boolean => {
    const r = role ?? roleKey ?? null;
    if (!r) return true; // unknown role => don't block
    if (r === 'owner') return true; // owner bypasses everything
    if (isRequired(routeKey)) return true;
    const v = map.get(`${r}:${routeKey}`);
    return v === undefined ? true : v !== false;
  };

  return { rows, map, isRouteEnabled, loading: isLoading };
};

/**
 * Mutation hook used by the Access Management page (owner only)
 * to upsert / delete role access toggles.
 */
export const useSaveRouteAccess = () => {
  const { clinic } = useClinic();
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async (changes: AccessRow[]) => {
      if (!clinic?.id) throw new Error('No clinic');
      if (changes.length === 0) return;
      const payload = changes.map((c) => ({
        clinic_id: clinic.id,
        role_key: c.role_key,
        route_key: c.route_key,
        enabled: c.enabled,
      }));
      const { error } = await tableRef().upsert(payload, {
        onConflict: 'clinic_id,role_key,route_key',
      });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clinic-role-access', clinic?.id] });
    },
  });
};

export const filterRoutesByAccess = (
  routes: PortalRouteDef[],
  isEnabled: (key: string) => boolean
) => routes.filter((r) => isEnabled(r.key));
