import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

/** Doctors + active staff of a clinic, for the per-line "Sold by" picker. */
export function useSoldByStaff(clinicId?: string | null) {
  const { data = [] } = useQuery({
    queryKey: ['sold-by-staff', clinicId],
    enabled: !!clinicId,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data: branches } = await supabase.from('clinic_branches').select('id').eq('clinic_id', clinicId!);
      const branchIds = (branches || []).map((b: any) => b.id);
      const [{ data: docs }, staffRes] = await Promise.all([
        supabase.from('doctor_profiles').select('user_id').eq('clinic_id', clinicId!),
        branchIds.length
          ? supabase.from('branch_staff').select('user_id, full_name').eq('is_active', true).in('branch_id', branchIds)
          : Promise.resolve({ data: [] as any[] }),
      ]);
      const map = new Map<string, string>();
      ((staffRes as any).data || []).forEach((s: any) => s.user_id && map.set(s.user_id, s.full_name || 'Staff'));
      const docIds = (docs || []).map((d: any) => d.user_id).filter(Boolean);
      if (docIds.length) {
        const { data: profs } = await supabase.from('profiles').select('id, full_name').in('id', docIds);
        (profs || []).forEach((p: any) => map.set(p.id, p.full_name || 'Doctor'));
      }
      return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
    },
  });
  return data;
}
