import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { fetchAllRows } from '@/lib/supabase/fetchAllRows';
import { loadClinicDoctors } from '@/lib/clinicDoctors';

/**
 * Clinic or branch 360° data for a period. Totals, trends and mixes are
 * computed in the database (get_clinic_360_summary); only small master lists
 * (branches, rooms, team) are read directly.
 */
export function useClinic360(clinicId: string | null | undefined, branchId: string | null, days: number) {
  return useQuery({
    queryKey: ['clinic-360', clinicId, branchId, days],
    enabled: !!clinicId,
    staleTime: 60_000,
    queryFn: async () => {
      const scope = (q: any) => (branchId ? q.eq('branch_id', branchId) : q);
      const [summaryR, branchesR, resourcesR, staffR, doctors] = await Promise.all([
        (supabase.rpc as any)('get_clinic_360_summary', { p_clinic_id: clinicId, p_branch_id: branchId || null, p_days: days }),
        supabase.from('clinic_branches').select('id, branch_name, branch_code, address, phone, gstin, tax_mode, is_active').eq('clinic_id', clinicId!).is('deleted_at', null).order('branch_name'),
        fetchAllRows(scope(supabase.from('clinic_resources').select('id, branch_id, resource_name, resource_type, is_active, is_available, shots_used, total_shot_capacity').eq('clinic_id', clinicId!).is('deleted_at', null).order('id'))),
        fetchAllRows(scope(supabase.from('branch_staff').select('id, branch_id, full_name, staff_role, is_active, user_id').eq('clinic_id', clinicId!).order('id'))),
        loadClinicDoctors(clinicId),
      ]);
      for (const r of [summaryR, branchesR, resourcesR, staffR]) if (r.error) throw r.error;
      const s: any = summaryR.data || {};
      const branches = branchesR.data || [];
      const num = (rows: any[] = [], keys: string[]) => rows.map((r) => { const o = { ...r }; keys.forEach((k) => { o[k] = Number(o[k]) || 0; }); return o; });
      const k = s.kpis || {};
      return {
        branches,
        resources: resourcesR.data || [],
        staff: staffR.data || [],
        doctors,
        kpis: {
          billed: Number(k.billed) || 0, collected: Number(k.collected) || 0, outstanding: Number(k.outstanding) || 0,
          visits: Number(k.visits) || 0, completed: Number(k.completed) || 0, noShows: Number(k.noShows) || 0,
          avgTicket: Number(k.avgTicket) || 0, lowStock: Number(k.lowStock) || 0, stockValue: Number(k.stockValue) || 0,
          invoices: Number(k.invoices) || 0,
        },
        trend: num(s.trend, ['billed', 'collected', 'visits']),
        statusMix: num(s.statusMix, ['value']),
        sourceMix: num(s.sourceMix, ['value']),
        revenueMix: num(s.revenueMix, ['value']),
        topServices: num(s.topServices, ['value']),
        doctorRevenue: num(s.doctorRevenue, ['value']),
        branchCompare: num(s.branchCompare, ['revenue', 'visits']),
        branchName: new Map(branches.map((b: any) => [b.id, b.branch_name])),
      };
    },
  });
}
