import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { subDays, startOfDay } from 'date-fns';

export type Doctor360Range = '7d' | '30d' | '90d' | 'mtd';

const rangeStart = (r: Doctor360Range) => {
  const now = new Date();
  if (r === 'mtd') return new Date(now.getFullYear(), now.getMonth(), 1);
  const days = r === '7d' ? 7 : r === '30d' ? 30 : 90;
  return subDays(startOfDay(now), days);
};

export function useDoctor360Metrics(doctorId: string, range: Doctor360Range = '30d', clinicId?: string | null) {
  return useQuery({
    queryKey: ['doctor-360-metrics', doctorId, range, clinicId ?? null],
    enabled: !!doctorId,
    queryFn: async () => {
      const start = rangeStart(range).toISOString();
      const end = new Date().toISOString();
      // Aggregated server-side so long ranges never download every appointment row.
      const { data, error } = await (supabase.rpc as any)('get_doctor_360_kpis', {
        p_doctor_id: doctorId, p_start: start, p_end: end, p_clinic_id: clinicId || null,
      });
      if (error) throw error;
      const d = (data || {}) as any;
      return {
        total: Number(d.total || 0), completed: Number(d.completed || 0), noShow: Number(d.noShow || 0),
        cancelled: Number(d.cancelled || 0), scheduled: Number(d.scheduled || 0),
        avgDuration: Number(d.avgDuration || 0), onTimePct: Number(d.onTimePct || 0),
        uniquePatients: Number(d.uniquePatients || 0), newCount: Number(d.newCount || 0), followup: Number(d.followup || 0),
        revenue: Number(d.revenue || 0), avgTicket: Number(d.avgTicket || 0),
        trendArr: (d.trendArr || []) as { date: string; count: number }[],
      };
    },
  });
}

export function useDoctorProfile(doctorId: string) {
  return useQuery({
    queryKey: ['doctor-360-profile', doctorId],
    enabled: !!doctorId,
    queryFn: async () => {
      let { data: profile } = await supabase
        .from('profiles')
        .select('id, full_name, email, avatar_url, phone')
        .eq('id', doctorId)
        .maybeSingle();
      // Therapists/staff on the calendar may not have a profile row readable here —
      // fall back to their staff record so name and details still show (KAN-78).
      let staffRole: string | null = null;
      if (!profile?.full_name) {
        const { data: st } = await (supabase.from('branch_staff') as any)
          .select('id, user_id, full_name, email, phone, staff_role')
          .or(`id.eq.${doctorId},user_id.eq.${doctorId}`)
          .limit(1)
          .maybeSingle();
        if (st) {
          staffRole = st.staff_role || null;
          profile = { id: st.user_id || st.id, full_name: st.full_name, email: st.email, phone: st.phone, avatar_url: (profile as any)?.avatar_url ?? null } as any;
        }
      }
      const { data: doc } = await supabase
        .from('doctor_profiles')
        .select('specialization, years_of_experience, is_verified, clinic_name, medical_license_number')
        .eq('user_id', doctorId)
        .maybeSingle();
      const { data: schedules = [] } = await (supabase
        .from('doctor_branch_schedules') as any)
        .select('branch_id, day_of_week, start_time, end_time, is_active, branches(branch_name)')
        .eq('doctor_id', doctorId)
        .eq('is_active', true);
      return { profile, doc, staffRole, schedules: schedules as any[] };
    },
  });
}

export function useDoctorPrescribing(doctorId: string, range: Doctor360Range = '30d', clinicId?: string | null) {
  return useQuery({
    queryKey: ['doctor-360-rx', doctorId, range, clinicId ?? null],
    enabled: !!doctorId,
    queryFn: async () => {
      const start = rangeStart(range).toISOString();
      const { data, error } = await (supabase.rpc as any)('get_doctor_360_prescribing', {
        p_doctor_id: doctorId, p_start: start, p_clinic_id: clinicId || null,
      });
      if (error) throw error;
      const d = (data || {}) as any;
      return {
        topMeds: (d.topMeds || []) as { name: string; count: number }[],
        topDx: (d.topDx || []) as { name: string; count: number }[],
        avgPerRx: String(d.avgPerRx ?? '0'),
        totalRx: Number(d.totalRx || 0),
      };
    },
  });
}
