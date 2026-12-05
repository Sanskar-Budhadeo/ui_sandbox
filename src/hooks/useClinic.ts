import { useEffect, useMemo } from 'react';
import { setActiveClinicCode } from '@/lib/reports/documentNaming';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/consumer/hooks/useAuth';
import { Clinic, ClinicAdmin, ClinicDoctor, ClinicAdminRole, LicenseTier } from '@/types/clinic';
import { getImpersonatedClinicId } from '@/admin/lib/impersonation';
import { timedQuery } from '@/lib/perf/queryTimer';
import { normalizeStorageUrl } from '@/lib/env/storageUrl';


interface UseClinicReturn {
  clinic: Clinic | null;
  licenseTier: LicenseTier | null;
  clinicAdmins: ClinicAdmin[];
  clinicDoctors: ClinicDoctor[];
  isClinicOwner: boolean;
  isClinicAdmin: boolean;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

export const useClinic = (): UseClinicReturn => {
  const { user } = useAuth();
  const impersonatedClinicId = getImpersonatedClinicId();

  const query = useQuery({
    queryKey: ['clinic-bootstrap', user?.id, impersonatedClinicId],
    enabled: !!user?.id,
    staleTime: 5 * 60_000,
    gcTime: 10 * 60_000,
    queryFn: async () => {
      if (impersonatedClinicId) {
        // Audited platform "view as clinic" session — scope the portal to the target clinic.
        const { data: clinicRow, error: clinicRowError } = await supabase
          .from('clinics')
          .select('*')
          .eq('id', impersonatedClinicId)
          .single();
        if (clinicRowError) throw clinicRowError;

        const [tierRes, adminsRes] = await Promise.all([
          clinicRow.license_tier_id
            ? supabase.from('license_tiers').select('*').eq('id', clinicRow.license_tier_id).single()
            : Promise.resolve({ data: null, error: null }),
          supabase.from('clinic_admins').select('*').eq('clinic_id', impersonatedClinicId),
        ]);

        return {
          clinic: clinicRow as unknown as Clinic,
          licenseTier: (tierRes.data as LicenseTier | null) || null,
          clinicAdmins: ((adminsRes.data || []) as unknown as ClinicAdmin[]),
          clinicDoctors: [] as ClinicDoctor[],
          isClinicOwner: true,
          isClinicAdmin: true,
        };
      }

      // Single round trip: clinic + tier + admins + doctors + role flags.
      const { data, error } = await timedQuery('clinic.bootstrap', async () =>
        await supabase.rpc('get_clinic_bootstrap')
      );
      if (error) throw error;

      const payload = (data || {}) as {
        clinic?: Clinic | null;
        licenseTier?: LicenseTier | null;
        clinicAdmins?: ClinicAdmin[];
        clinicDoctors?: any[];
        isClinicOwner?: boolean;
        isClinicAdmin?: boolean;
      };

      if (!payload.clinic) {
        return {
          clinic: null,
          licenseTier: null,
          clinicAdmins: [] as ClinicAdmin[],
          clinicDoctors: [] as ClinicDoctor[],
          isClinicOwner: false,
          isClinicAdmin: false,
        };
      }

      const processedDoctors: ClinicDoctor[] = (payload.clinicDoctors || []).map((doc: any) => ({
        id: doc.id,
        user_id: doc.user_id,
        clinic_id: doc.clinic_id,
        is_clinic_owner: doc.is_clinic_owner,
        medical_license_number: doc.medical_license_number,
        specialization: doc.specialization,
        credentials: doc.credentials,
        clinic_name: doc.clinic_name,
        clinic_address: doc.clinic_address,
        is_verified: doc.is_verified,
        full_name: doc.full_name,
        email: doc.email,
        phone: doc.phone,
        avatar_url: doc.avatar_url,
      }));

      return {
        clinic: payload.clinic as Clinic,
        licenseTier: (payload.licenseTier as LicenseTier | null) || null,
        clinicAdmins: (payload.clinicAdmins || []) as ClinicAdmin[],
        clinicDoctors: processedDoctors,
        isClinicOwner: !!payload.isClinicOwner,
        isClinicAdmin: !!payload.isClinicAdmin,
      };
    },
  });

  const empty = useMemo(() => ({
    clinic: null,
    licenseTier: null,
    clinicAdmins: [] as ClinicAdmin[],
    clinicDoctors: [] as ClinicDoctor[],
    isClinicOwner: false,
    isClinicAdmin: false,
  }), []);

  const data = query.data ?? empty;

  // Rows copied between Supabase projects keep the source project's absolute
  // storage host, which this environment cannot serve. Rewrite branding URLs to
  // the connected project so the logo renders instead of silently 404-ing.
  const clinic = useMemo(() => {
    const row = data.clinic as any;
    if (!row) return data.clinic;
    return {
      ...row,
      clinic_logo_url: normalizeStorageUrl(row.clinic_logo_url),
      clinic_favicon_url: normalizeStorageUrl(row.clinic_favicon_url),
    } as Clinic;
  }, [data.clinic]);

  // Keep the shared document-naming helper aware of the active clinic so every
  // generated PDF carries the clinic code.
  useEffect(() => {
    const code = (data.clinic as any)?.clinic_code;
    if (code) setActiveClinicCode(code);
  }, [(data.clinic as any)?.clinic_code]);

  return {
    clinic,

    licenseTier: data.licenseTier,
    clinicAdmins: data.clinicAdmins,
    clinicDoctors: data.clinicDoctors,
    isClinicOwner: data.isClinicOwner,
    isClinicAdmin: data.isClinicAdmin,
    loading: !!user?.id && query.isLoading,
    error: query.error instanceof Error ? query.error.message : null,
    refetch: async () => { await query.refetch(); },
  };
};
