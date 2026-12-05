import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Resolves doctor / staff user IDs to display names with a robust fallback
 * chain that never returns the literal string "Unknown Doctor".
 *
 * Fallback order:
 *  1. profiles.full_name
 *  2. profiles.email prefix (before @)
 *  3. doctor_profiles.specialization (if any)
 *  4. "Dr. ••<last 4 of uuid>"
 *
 * Usage:
 *   const { resolve, isLoading } = useDoctorNameResolver(clinicId);
 *   const name = resolve(row.doctor_id);
 */
export function useDoctorNameResolver(clinicId?: string | null) {
  const enabled = !!clinicId;

  const { data, isLoading } = useQuery({
    queryKey: ['doctor-name-directory', clinicId],
    enabled,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      // 1. Gather every doctor_id referenced anywhere in clinic data.
      const sb: any = supabase;
      const [appts, invs, bookings, dps, admins] = await Promise.all([
        sb.from('appointments').select('doctor_id').eq('clinic_id', clinicId!).not('doctor_id', 'is', null),
        sb.from('invoices').select('doctor_id').eq('clinic_id', clinicId!).not('doctor_id', 'is', null),
        sb.from('procedure_bookings').select('doctor_id').not('doctor_id', 'is', null).limit(2000),
        sb.from('doctor_profiles').select('user_id, specialization').eq('clinic_id', clinicId!),
        sb.from('clinic_admins').select('user_id').eq('clinic_id', clinicId!),
      ]);

      const ids = new Set<string>();
      appts.data?.forEach((r: any) => r.doctor_id && ids.add(r.doctor_id));
      invs.data?.forEach((r: any) => r.doctor_id && ids.add(r.doctor_id));
      bookings.data?.forEach((r: any) => r.doctor_id && ids.add(r.doctor_id));
      dps.data?.forEach((r: any) => r.user_id && ids.add(r.user_id));
      admins.data?.forEach((r: any) => r.user_id && ids.add(r.user_id));

      const idList = Array.from(ids);
      const specMap = new Map<string, string | null>();
      dps.data?.forEach((r: any) => specMap.set(r.user_id, r.specialization || null));

      if (idList.length === 0) {
        return { profiles: new Map<string, { full_name: string | null; email: string | null }>(), specMap };
      }

      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, full_name, email')
        .in('id', idList);

      const pMap = new Map<string, { full_name: string | null; email: string | null }>();
      profiles?.forEach((p: any) => pMap.set(p.id, { full_name: p.full_name, email: p.email }));

      return { profiles: pMap, specMap };
    },
  });

  const resolve = useMemo(() => {
    return (doctorId?: string | null): string => {
      if (!doctorId) return 'Unassigned';
      const p = data?.profiles.get(doctorId);
      const name = p?.full_name?.trim();
      if (name) return name.startsWith('Dr') ? name : `Dr. ${name}`;
      const email = p?.email?.trim();
      if (email) {
        const prefix = email.split('@')[0];
        return `Dr. ${prefix}`;
      }
      const spec = data?.specMap.get(doctorId);
      if (spec) return `Dr. (${spec})`;
      const short = doctorId.slice(-4);
      return `Dr. ••${short}`;
    };
  }, [data]);

  return { resolve, isLoading, ready: !!data };
}
